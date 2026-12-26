/** Entry point on Vercel. */
const db = require('../server/db');
const logger = require('../server/logger');
const createApp = require('../server/app');

let ready = null;

module.exports = async (req, res) => {
  let app;
  try {
    ready ??= db.init().then(createApp);
    app = await ready;
  } catch (error) {
    ready = null; // try again on the next request
    logger.error('Could not start', { message: error.message, code: error.code });
    res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Retry-After': '10' });
    res.end(JSON.stringify({ error: 'The service is not available right now. Please try again in a moment.' }));
    return;
  }
  app(req, res);
};
