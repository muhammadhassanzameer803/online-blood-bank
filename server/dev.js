/**
 * Runs the API and the built website together on one address: npm run build:web, then npm run server.
 * Without DATABASE_URL the data lives in memory and disappears when this stops.
 */
const path = require('path');
const express = require('express');
const config = require('./config');
const db = require('./db');
const createApp = require('./app');

db.init().then(() => {
  const dist = path.join(__dirname, '..', 'dist');
  const { headers } = require('../vercel.json');
  const site = express();
  const api = createApp();
  site.use((req, res, next) => {
    if (req.path.startsWith('/api')) return api(req, res);
    // The same security headers as the live site. HTTPS-only rules make no sense on localhost.
    for (const rule of headers) if (new RegExp(`^${rule.source}$`).test(req.path)) rule.headers.forEach(({ key, value }) => key !== 'Strict-Transport-Security' && res.setHeader(key, value));
    next();
  });
  site.use(express.static(dist));
  site.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
  site.listen(config.port, () => console.log(`BloodConnect is running at http://localhost:${config.port}`));
});
