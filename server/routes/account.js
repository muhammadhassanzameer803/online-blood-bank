/** Sign-up, sign-in, recovery and the person's own account. */
const express = require('express');
const db = require('../db');
const v = require('../validate');
const { GROUPS } = require('../blood');
const { eligibility } = require('../donor');
const auth = require('../auth');

const { wrap, requireUser } = auth;
const profile = (user) => ({ ...user, ...eligibility(user) });

module.exports = (limits) => {
  const router = express.Router();
  // Checked when the account is unknown, so timing does not reveal who is registered.
  const dummy = auth.hashPassword('no-such-account');

  router.post('/register', limits.register, wrap(async (req, res) => {
    const { body } = req;
    const [lat, lng] = v.position(body, 2);
    const user = [v.text(body, 'name', 'Name', { min: 2, max: 60 }), v.email(body), v.password(body.password),
      v.oneOf(body, 'bloodGroup', 'blood group', GROUPS), v.phone(body), v.text(body, 'city', 'City', { max: 60 }),
      lat, lng, body.available !== false, v.date(body, 'lastDonation', 'Last donation', { required: false, max: v.day() })];
    if (await db.one('SELECT 1 FROM users WHERE email = $1', [user[1]])) throw new v.HttpError(409, 'An account with this email already exists.');
    const recoveryCode = auth.newRecoveryCode();
    const [password, recovery] = await Promise.all([auth.hashPassword(user[2]), auth.hashPassword(auth.cleanCode(recoveryCode))]);
    user[2] = password;
    const row = await db.one(`INSERT INTO users (name, email, password, blood_group, phone, city, lat, lng, available, last_donation, recovery)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [...user, recovery]);
    res.status(201).json({ recoveryCode, ...await auth.startSession(req, res, row.id) });
  }));

  router.post('/login', limits.loginByAddress, limits.login, wrap(async (req, res) => {
    const email = v.text(req.body, 'email', 'Email', { max: 254 }).toLowerCase();
    const { password } = req.body;
    if (typeof password !== 'string' || !password || password.length > 128) throw new v.HttpError(400, 'Enter your password.');
    const user = await db.one('SELECT id, password FROM users WHERE email = $1', [email]);
    const valid = await auth.verifyPassword(password, user ? user.password : await dummy);
    if (!user || !valid) throw new v.HttpError(401, 'Wrong email or password.');
    await Promise.all([limits.login.forgive(req), limits.loginByAddress.forgive(req)]);
    res.json(await auth.startSession(req, res, user.id));
  }));

  /** The recovery code is shown once at sign-up and replaced each time it is used. */
  router.post('/recover', limits.loginByAddress, limits.login, wrap(async (req, res) => {
    const email = v.email(req.body);
    const next = v.password(req.body.password);
    const user = await db.one('SELECT id, recovery FROM users WHERE email = $1', [email]);
    const valid = await auth.verifyPassword(auth.cleanCode(String(req.body.code || '').slice(0, 40)), user ? user.recovery : await dummy);
    if (!user || !valid) throw new v.HttpError(401, 'That email and recovery code do not match.');
    const recoveryCode = auth.newRecoveryCode();
    const hashes = await Promise.all([auth.hashPassword(next), auth.hashPassword(auth.cleanCode(recoveryCode))]);
    await db.query('UPDATE users SET password = $1, recovery = $2 WHERE id = $3', [...hashes, user.id]);
    await db.query('DELETE FROM sessions WHERE user_id = $1', [user.id]);
    res.json({ recoveryCode, ...await auth.startSession(req, res, user.id) });
  }));

  router.post('/logout', wrap(async (req, res) => { await auth.endSession(req, res); res.json({ ok: true }); }));

  router.get('/me', requireUser, (req, res) => res.json(profile(req.user)));

  router.patch('/me', requireUser, wrap(async (req, res) => {
    // Fields that are not sent keep their value.
    const body = { ...req.user, ...req.body };
    const [lat, lng] = v.position(body, 2);
    await db.query(`UPDATE users SET name = $1, phone = $2, city = $3, lat = $4, lng = $5, available = $6, last_donation = $7,
        blood_group = $8 WHERE id = $9`,
    [v.text(body, 'name', 'Name', { min: 2, max: 60 }), v.phone(body), v.text(body, 'city', 'City', { max: 60 }), lat, lng,
      body.available === true, v.date(body, 'lastDonation', 'Last donation', { required: false, max: v.day() }),
      v.oneOf(body, 'bloodGroup', 'blood group', GROUPS), req.user.id]);
    res.json(profile(await db.one(`SELECT id, name, email, blood_group, phone, city, lat, lng, available, last_donation, created_at
      FROM users WHERE id = $1`, [req.user.id])));
  }));

  const checkPassword = async (req, value) => {
    const { password } = await db.one('SELECT password FROM users WHERE id = $1', [req.user.id]);
    if (typeof value !== 'string' || value.length > 128 || !(await auth.verifyPassword(value, password))) {
      throw new v.HttpError(400, 'Your current password is not correct.');
    }
    await limits.password.forgive(req);
  };

  router.post('/me/password', requireUser, limits.password, wrap(async (req, res) => {
    const next = v.password(req.body.newPassword);
    await checkPassword(req, req.body.currentPassword);
    await db.query('UPDATE users SET password = $1 WHERE id = $2', [await auth.hashPassword(next), req.user.id]);
    await db.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [req.user.id, req.sessionHash]);
    res.json({ ok: true });
  }));

  /** Removes the person and everything linked to them. */
  router.post('/me/delete', requireUser, limits.password, wrap(async (req, res) => {
    await checkPassword(req, req.body.currentPassword);
    await db.query('DELETE FROM users WHERE id = $1', [req.user.id]);
    await auth.endSession(req, res);
    res.json({ ok: true });
  }));

  return router;
};
