/** Structured one-line logs to stdout/stderr. Never pass passwords, tokens or request bodies. */
const write = (stream, level) => (message, data) =>
  stream(`[${new Date().toISOString()}] ${level} ${message}${data ? ` ${JSON.stringify(data)}` : ''}`);

module.exports = {
  info: write(console.log, 'INFO'),
  warn: write(console.warn, 'WARN'),
  error: write(console.error, 'ERROR')
};
