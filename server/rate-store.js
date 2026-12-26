/** Keeps express-rate-limit counters in the database. */
const crypto = require('crypto');
const db = require('./db');

module.exports = class DatabaseStore {
  constructor(name) {
    this.prefix = `${name}:`;
  }

  init({ windowMs }) {
    this.windowMs = windowMs;
  }

  hash(key) {
    return crypto.createHash('sha256').update(this.prefix + key).digest('hex');
  }

  /** One statement, so attempts arriving together are all counted. */
  async increment(key) {
    const row = await db.one(
      `INSERT INTO rate_limits AS r (key, hits, reset_at) VALUES ($1, 1, NOW() + $2 * INTERVAL '1 millisecond')
       ON CONFLICT (key) DO UPDATE SET
         hits = CASE WHEN r.reset_at <= NOW() THEN 1 ELSE r.hits + 1 END,
         reset_at = CASE WHEN r.reset_at <= NOW() THEN EXCLUDED.reset_at ELSE r.reset_at END
       RETURNING hits, reset_at`, [this.hash(key), this.windowMs]);
    return { totalHits: row.hits, resetTime: new Date(row.resetAt) };
  }

  async decrement(key) {
    await db.query('UPDATE rate_limits SET hits = hits - 1 WHERE key = $1 AND hits > 0', [this.hash(key)]);
  }

  async resetKey(key) {
    await db.query('DELETE FROM rate_limits WHERE key = $1', [this.hash(key)]);
  }
};
