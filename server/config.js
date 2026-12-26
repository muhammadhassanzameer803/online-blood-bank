/** Configuration: the only place on the server that reads environment variables. */
const env = process.env;
const onVercel = Boolean(env.VERCEL);

module.exports = {
  onVercel,
  isProduction: env.NODE_ENV === 'production',
  port: Number(env.PORT) || 4000,
  databaseUrl: env.DATABASE_URL || null,
  trustProxy: onVercel ? 1 : 0,
  secureCookies: env.NODE_ENV === 'production',
  sessionDays: 30,
  // Whole blood: most services ask for about three months between donations.
  donationGapDays: 90,
  // The helper uses Claude when a key is set, and its built-in guide when not.
  aiEnabled: Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN),
  aiModel: env.AI_MODEL || 'claude-opus-5-6',
  aiDailyLimit: Number(env.AI_DAILY_LIMIT) || 300
};
