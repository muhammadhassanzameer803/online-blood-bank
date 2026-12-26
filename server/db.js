/**
 * Database access. With DATABASE_URL this is PostgreSQL (Neon); without it, in
 * development and tests, PGlite: real PostgreSQL inside Node, kept in memory.
 */
const fs = require('fs');
const path = require('path');
const config = require('./config');
const logger = require('./logger');

let driver = null;

const camel = (key) => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const mapRow = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [camel(k), v]));
const mapper = (run) => async (sql, params = []) => (await run(sql, params)).rows.map(mapRow);

function createPostgres() {
  const { Pool, types } = require('pg');
  types.setTypeParser(1082, (value) => value); // keep DATE as YYYY-MM-DD, without a time zone shift
  const url = new URL(config.databaseUrl);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  url.searchParams.delete('sslmode'); // the certificate is always checked, whatever the URL says
  const pool = new Pool({
    connectionString: url.toString(), ssl: local ? false : { rejectUnauthorized: true },
    max: config.onVercel ? 5 : 10, idleTimeoutMillis: config.onVercel ? 5_000 : 30_000,
    connectionTimeoutMillis: 15_000, query_timeout: 15_000
  });
  pool.on('error', (error) => logger.warn('Idle database connection lost', { message: error.message }));
  return {
    query: mapper((sql, params) => pool.query(sql, params)),
    async transaction(work) {
      const client = await pool.connect();
      let broken;
      try {
        await client.query('BEGIN');
        const result = await work(mapper((sql, params) => client.query(sql, params)), (sql) => client.query(sql));
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch((e) => { broken = e; });
        throw error;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end()
  };
}

async function createEmbedded() {
  const { PGlite } = await import('@electric-sql/pglite');
  const lite = await PGlite.create({ parsers: { 1082: (value) => value } });
  return {
    query: mapper((sql, params) => lite.query(sql, params)),
    transaction: (work) => lite.transaction((tx) => work(mapper((sql, params) => tx.query(sql, params)), (sql) => tx.exec(sql))),
    close: () => lite.close()
  };
}

async function migrate() {
  const dir = path.join(__dirname, 'migrations');
  await driver.transaction(async (query, exec) => {
    await query('SELECT pg_advisory_xact_lock(515151)');
    await exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
    const done = new Set((await query('SELECT name FROM schema_migrations')).map((row) => row.name));
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.sql')).sort()) {
      if (done.has(file)) continue;
      await exec(fs.readFileSync(path.join(dir, file), 'utf8'));
      await query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      logger.info(`Applied migration ${file}`);
    }
  });
}

module.exports = {
  async init() {
    if (config.isProduction && !config.databaseUrl) throw new Error('DATABASE_URL is required in production.');
    driver = config.databaseUrl ? createPostgres() : await createEmbedded();
    try { await migrate(); } catch (error) { await module.exports.close().catch(() => {}); throw error; }
  },
  query: (sql, params) => driver.query(sql, params),
  one: async (sql, params) => (await driver.query(sql, params))[0] || null,
  /** Runs work(query) atomically: any throw rolls everything back. */
  transaction: (work) => driver.transaction(work),
  close: async () => { const old = driver; driver = null; if (old) await old.close(); }
};
