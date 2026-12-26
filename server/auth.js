/** Passwords, sessions and limits. Browsers use an HttpOnly cookie; the phone app sends the token itself. */
const crypto = require('crypto');
const { promisify } = require('util');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const config = require('./config');
const db = require('./db');
const DatabaseStore = require('./rate-store');
const { HttpError } = require('./validate');

const scrypt = promisify(crypto.scrypt);
const PARAMS = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password.normalize('NFKC'), salt, 32, PARAMS);
  return `${salt.toString('base64')}$${key.toString('base64')}`;
}
async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split('$');
  const key = await scrypt(password.normalize('NFKC'), Buffer.from(salt, 'base64'), 32, PARAMS);
  return crypto.timingSafeEqual(key, Buffer.from(hash, 'base64'));
}

// No 0/O/1/I, so the code can be written down without mistakes.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newRecoveryCode = () => Array.from({ length: 4 }, () =>
  Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('')).join('-');
const cleanCode = (code) => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const COOKIE = config.secureCookies ? '__Host-sid' : 'sid';
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: config.secureCookies, path: '/' };
const isNative = (req) => req.get('x-client') === 'app';
const wrap = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function readToken(req) {
  const bearer = /^Bearer (\S+)$/.exec(req.get('authorization') || '');
  if (bearer) return bearer[1];
  const cookie = (req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  return cookie ? cookie.slice(COOKIE.length + 1) : null;
}

const loadUser = wrap(async (req, res, next) => {
  const token = readToken(req);
  if (token) {
    req.sessionHash = sha256(token);
    req.user = await db.one(`SELECT u.id, u.name, u.email, u.blood_group, u.phone, u.city, u.lat, u.lng, u.available,
        u.last_donation, u.created_at
      FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > NOW()`, [req.sessionHash]);
  }
  next();
});
const requireUser = (req, res, next) => next(req.user ? undefined : new HttpError(401, 'Please sign in.'));

/** Returns the token only to the phone app; a browser never sees it in JavaScript. */
async function startSession(req, res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const lifetime = config.sessionDays * 86400_000;
  await db.query('DELETE FROM sessions WHERE expires_at < NOW()');
  await db.query('DELETE FROM rate_limits WHERE reset_at < NOW()');
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)',
    [sha256(token), userId, new Date(Date.now() + lifetime).toISOString()]);
  if (isNative(req)) return { token };
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: lifetime });
  return {};
}
async function endSession(req, res) {
  if (req.sessionHash) await db.query('DELETE FROM sessions WHERE token_hash = $1', [req.sessionHash]);
  res.clearCookie(COOKIE, cookieOptions);
}

/** Refuses writes that a browser sends from another site. */
function sameOriginOnly(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.get('sec-fetch-site');
  const origin = req.get('origin');
  let allowed = true;
  if (site) allowed = site === 'same-origin' || site === 'none';
  else if (origin) { try { allowed = new URL(origin).host === req.get('host'); } catch { allowed = false; } }
  next(allowed ? undefined : new HttpError(403, 'Cross-site request refused.'));
}

const byAddress = (req) => ipKeyGenerator(req.ip);
const byUser = (req) => `user:${req.user.id}`;
/** Counted in the database, so it holds across instances. forgive(req) takes back a successful attempt. */
function limiter(name, minutes, limit, message, keyGenerator, options = {}) {
  const store = new DatabaseStore(name);
  const middleware = rateLimit({
    windowMs: minutes * 60_000, limit, store, keyGenerator, standardHeaders: 'draft-7', legacyHeaders: false, ...options,
    handler: (req, res) => res.status(429).json({ error: message })
  });
  middleware.forgive = (req) => store.decrement(keyGenerator(req));
  return middleware;
}
const createLimits = () => ({
  login: limiter('login', 15, 8, 'Too many attempts. Try again in 15 minutes.',
    (req) => `${byAddress(req)}|${String(req.body.email || '').trim().toLowerCase().slice(0, 254)}`),
  loginByAddress: limiter('login-address', 15, 40, 'Too many attempts. Try again in 15 minutes.', byAddress),
  register: limiter('register', 60, 20, 'Too many new accounts from this address. Try again later.', byAddress),
  password: limiter('password', 15, 8, 'Too many attempts. Try again in 15 minutes.', byUser),
  request: limiter('request', 60, 6, 'You have posted several requests this hour. Try again later.', byUser, { skipFailedRequests: true }), // a typing mistake is not a post
  invite: limiter('invite', 60, 30, 'You have asked many donors this hour. Give them time to answer.', byUser),
  places: limiter('places', 10, 40, 'You are looking up many places. Wait a few minutes.', byUser),
  assistant: limiter('assistant', 60, 40, 'You have asked the helper a lot this hour. Try again later.', byUser),
  message: limiter('message', 1, 30, 'You are sending messages very quickly. Wait a moment.', byUser)
});

module.exports = { wrap, hashPassword, verifyPassword, newRecoveryCode, cleanCode, loadUser, requireUser, startSession, endSession, sameOriginOnly, createLimits };
