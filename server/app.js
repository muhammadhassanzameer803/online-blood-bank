/** Builds the API. Kept apart from its entry points (api/index.js, dev.js) so tests can run it too. */
const express = require('express');
const helmet = require('helmet');
const config = require('./config');
const db = require('./db');
const logger = require('./logger');
const { HttpError } = require('./validate');
const { wrap, loadUser, requireUser, sameOriginOnly, createLimits } = require('./auth');

const DB_ERRORS = { 23505: [409, 'That already exists.'], 23503: [400, 'A linked record no longer exists.'], 23514: [400, 'One of the values is not allowed.'] };

module.exports = function createApp() {
  const app = express();
  const limits = createLimits();
  const api = express.Router();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.set('query parser', 'simple');
  app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } }));

  api.use((req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
  api.use(sameOriginOnly, express.json({ limit: '20kb' }), loadUser);
  api.use((req, res, next) => { if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) req.body = {}; next(); });
  api.get('/health', wrap(async (req, res) => { await db.one('SELECT 1'); res.json({ ok: true }); }));
  api.use(require('./routes/account')(limits));
  api.use(requireUser);
  api.use(require('./routes/donors')(limits));
  api.use(require('./routes/requests')(limits));
  api.use(require('./routes/assistant')(limits));
  app.use('/api', api);

  app.use((req, res, next) => next(new HttpError(404, 'Not found.')));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const [status, message] = err instanceof HttpError ? [err.status, err.message]
      : DB_ERRORS[err.code] || (err.status >= 400 && err.status < 500 ? [err.status, 'The request could not be read.'] : [500, 'Something went wrong on the server. Please try again.']);
    if (status === 500) logger.error('Unhandled error', { method: req.method, path: req.path, message: err.message, stack: err.stack });
    res.status(status).json({ error: message });
  });
  return app;
};
