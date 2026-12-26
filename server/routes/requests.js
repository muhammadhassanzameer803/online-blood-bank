/** Blood requests, the offers on them, chat, history and notifications. */
const express = require('express');
const db = require('../db');
const v = require('../validate');
const { GROUPS, canGive, patientsFor } = require('../blood');
const { eligibility, notBlockedSql, readySql, shortName } = require('../donor');
const { wrap } = require('../auth');

const URGENCY = ['Critical', 'Urgent', 'Planned'];
const urgencyOrder = `CASE r.urgency WHEN 'Critical' THEN 0 WHEN 'Urgent' THEN 1 ELSE 2 END`;
const givenUnits = `(SELECT COALESCE(SUM(x.units), 0)::int FROM offers x WHERE x.request_id = r.id AND x.status = 'Donated')`;

const notify = (query, userId, title, body, link) =>
  query('INSERT INTO notifications (user_id, title, body, link) VALUES ($1, $2, $3, $4)', [userId, title, body, link]);

module.exports = (limits) => {
  const router = express.Router();

  // ─── Requests ──────────────────────────────────────────────

  /** Open requests from other people, the ones this person can help first. */
  const nearby = (user, limit = 100) => db.query(`SELECT * FROM (
      SELECT r.id, r.blood_group, r.units, ${givenUnits} AS units_given, r.hospital, r.city, r.lat, r.lng, r.urgency, r.needed_by, r.created_at,
        km_between($1, $2, r.lat, r.lng) AS km, r.blood_group = ANY($3) AS compatible, ${urgencyOrder} AS urgency_order,
        (SELECT o.status FROM offers o WHERE o.request_id = r.id AND o.donor_id = $4) AS my_offer
      FROM requests r WHERE r.status = 'Open' AND r.needed_by >= $5 AND r.user_id <> $4 AND ${notBlockedSql('r.user_id', 4)}) q
    ORDER BY compatible DESC, (km <= 100) DESC, urgency_order, needed_by, km LIMIT ${limit}`,
  [user.lat, user.lng, patientsFor(user.bloodGroup), user.id, v.day()])
    .then((rows) => rows.map(({ urgencyOrder: _, ...row }) => ({ ...row, km: Math.round(row.km) })));

  const mine = (user) => db.query(`SELECT r.id, r.patient_name, r.blood_group, r.units, ${givenUnits} AS units_given, r.hospital, r.city, r.lat, r.lng,
      r.urgency, r.needed_by, r.status, r.created_at, r.status = 'Open' AND r.needed_by < $2 AS expired,
      (SELECT COUNT(*)::int FROM offers o WHERE o.request_id = r.id AND o.status = 'Pending' AND o.origin = 'donor') AS new_offers,
      (SELECT COUNT(*)::int FROM offers o WHERE o.request_id = r.id AND o.status = 'Accepted') AS accepted
    FROM requests r WHERE r.user_id = $1 ORDER BY (r.status = 'Open') DESC, r.created_at DESC LIMIT 100`, [user.id, v.day()]);

  router.get('/requests', wrap(async ({ user }, res) => {
    const [others, own] = await Promise.all([nearby(user), mine(user)]);
    res.json({ nearby: others, mine: own });
  }));

  router.post('/requests', limits.request, wrap(async ({ body, user }, res) => {
    const [lat, lng] = v.position(body, 4);
    const fields = [user.id, v.text(body, 'patientName', 'Patient name', { min: 2, max: 60 }), v.oneOf(body, 'bloodGroup', 'blood group', GROUPS),
      v.integer(body.units, 'Units', 1, 20), v.text(body, 'hospital', 'Hospital', { max: 120 }), v.text(body, 'city', 'City', { max: 60 }), lat, lng,
      v.oneOf(body, 'urgency', 'level of urgency', URGENCY),
      v.date(body, 'neededBy', 'Needed by', { min: v.day(), max: v.day(90) }), v.text(body, 'note', 'Note', { max: 500, required: false }), body.exactPlace === true];
    const id = await db.transaction(async (query) => {
      const [row] = await query(`INSERT INTO requests (user_id, patient_name, blood_group, units, hospital, city, lat, lng, urgency, needed_by, note, exact_place)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`, fields);
      // Tell the closest donors who can give right now.
      await query(`INSERT INTO notifications (user_id, title, body, link)
        SELECT u.id, $1, $2, $3 FROM users u WHERE u.blood_group = ANY($4) AND u.id <> $5 AND ${readySql(6)} AND ${notBlockedSql('u.id', 5)}
          AND km_between($7, $8, u.lat, u.lng) <= 50 ORDER BY km_between($7, $8, u.lat, u.lng) LIMIT 50`,
      [`${fields[2]} blood needed near you`, `${fields[3]} ${fields[3] === 1 ? 'unit' : 'units'} at ${fields[4]}, ${fields[5]}.`, `/request/${row.id}`,
        GROUPS.filter((group) => canGive(group, fields[2])), user.id, v.day(), lat, lng]);
      return row.id;
    });
    res.status(201).json({ id });
  }));

  router.get('/requests/:id', wrap(async ({ params, user }, res) => {
    const request = await db.one(`SELECT r.*, ${givenUnits} AS units_given, u.name AS owner_name, u.phone AS owner_phone, km_between($2, $3, r.lat, r.lng) AS km,
        r.status = 'Open' AND r.needed_by < $5 AS expired
      FROM requests r JOIN users u ON u.id = r.user_id WHERE r.id = $1 AND (r.user_id = $4 OR ${notBlockedSql('r.user_id', 4)})`,
    [v.id(params.id), user.lat, user.lng, user.id, v.day()]);
    if (!request) throw new v.HttpError(404, 'This request is not available.');
    const own = request.userId === user.id;
    const offers = await db.query(`SELECT o.id, o.donor_id, o.origin, o.status, o.units, o.donated_on, o.created_at, u.name, u.blood_group, u.city, u.phone,
        km_between($2, $3, u.lat, u.lng) AS km
      FROM offers o JOIN users u ON u.id = o.donor_id WHERE o.request_id = $1 ${own ? '' : 'AND o.donor_id = $4'} ORDER BY o.created_at`,
    [request.id, request.lat, request.lng, ...(own ? [] : [user.id])]);
    const agreed = (offer) => offer && ['Accepted', 'Donated'].includes(offer.status);
    const myOffer = own ? null : offers[0] || null;
    // The patient's name and both phone numbers appear only once the two people have agreed.
    const open = own || agreed(myOffer);
    res.json({
      id: request.id, own, ownerId: request.userId, bloodGroup: request.bloodGroup, units: request.units, unitsGiven: request.unitsGiven,
      hospital: request.hospital, city: request.city, lat: request.lat, lng: request.lng, exactPlace: request.exactPlace, km: Math.round(request.km), urgency: request.urgency,
      neededBy: request.neededBy, note: request.note, status: request.status, expired: request.expired, createdAt: request.createdAt,
      compatible: canGive(user.bloodGroup, request.bloodGroup), canDonate: eligibility(user).canDonate,
      patientName: open ? request.patientName : null, ownerName: open ? request.ownerName : shortName(request.ownerName), ownerPhone: open && !own ? request.ownerPhone : null,
      myOffer: myOffer && { id: myOffer.id, origin: myOffer.origin, status: myOffer.status },
      offers: own ? offers.map((o) => ({ ...o, km: Math.max(1, Math.round(o.km)), name: agreed(o) ? o.name : shortName(o.name), phone: agreed(o) ? o.phone : null })) : []
    });
  }));

  router.patch('/requests/:id/cancel', wrap(async ({ params, user }, res) => {
    await db.transaction(async (query) => {
      const [row] = await query(`UPDATE requests SET status = 'Cancelled', closed_at = NOW() WHERE id = $1 AND user_id = $2 AND status = 'Open' RETURNING id, hospital`,
        [v.id(params.id), user.id]);
      if (!row) throw new v.HttpError(409, 'Only your own open request can be closed.');
      const freed = await query(`UPDATE offers SET status = 'Withdrawn' WHERE request_id = $1 AND status IN ('Pending', 'Accepted') RETURNING donor_id`, [row.id]);
      for (const offer of freed) await notify(query, offer.donorId, 'Blood no longer needed', `The request at ${row.hospital} was closed. Thank you for being ready.`, `/request/${row.id}`);
    });
    res.json({ ok: true });
  }));

  // ─── Offers and invitations ────────────────────────────────

  async function addOffer(requestId, donor, origin, allowed) {
    return db.transaction(async (query) => {
      const [request] = await query('SELECT * FROM requests WHERE id = $1 FOR UPDATE', [requestId]);
      if (!request || !allowed(request)) throw new v.HttpError(404, 'This request is not available.');
      if (request.status !== 'Open' || request.neededBy < v.day()) throw new v.HttpError(409, 'This request is closed.');
      const [blocked] = await query('SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)', [donor.id, request.userId]);
      if (blocked) throw new v.HttpError(404, 'This request is not available.');
      if (!canGive(donor.bloodGroup, request.bloodGroup)) throw new v.HttpError(400, `${donor.bloodGroup} blood does not suit a ${request.bloodGroup} patient.`);
      if (!eligibility(donor).canDonate) throw new v.HttpError(400, origin === 'donor' ? 'You are not ready to donate yet. Check your availability and last donation.' : 'This donor cannot give right now.');
      // Someone who withdrew earlier may offer again; a declined pair stays declined.
      const [offer] = await query(`INSERT INTO offers (request_id, donor_id, origin) VALUES ($1, $2, $3)
        ON CONFLICT (request_id, donor_id) DO UPDATE SET status = 'Pending', origin = EXCLUDED.origin, created_at = NOW()
          WHERE offers.status = 'Withdrawn' AND EXCLUDED.origin = 'donor' RETURNING id`, [requestId, donor.id, origin]);
      if (!offer) throw new v.HttpError(409, origin === 'donor' ? 'You have already answered this request.' : 'This donor has already been asked.');
      if (origin === 'donor') await notify(query, request.userId, 'A donor can help', `${shortName(donor.name)} (${donor.bloodGroup}) offered to donate.`, `/request/${requestId}`);
      else await notify(query, donor.id, 'Someone asked you for blood', `${request.bloodGroup} is needed at ${request.hospital}, ${request.city}.`, `/request/${requestId}`);
      return offer;
    });
  }

  router.post('/requests/:id/offer', wrap(async ({ params, user }, res) => {
    res.status(201).json(await addOffer(v.id(params.id), user, 'donor', (request) => request.userId !== user.id));
  }));

  router.post('/requests/:id/invite', limits.invite, wrap(async ({ body, params, user }, res) => {
    const donor = await db.one('SELECT id, name, blood_group, available, last_donation FROM users WHERE id = $1', [v.id(body.donorId)]);
    if (!donor || donor.id === user.id) throw new v.HttpError(404, 'This donor is not available.');
    res.status(201).json(await addOffer(v.id(params.id), donor, 'invite', (request) => request.userId === user.id));
  }));

  router.patch('/offers/:id', wrap(async ({ body, params, user }, res) => {
    const action = v.oneOf(body, 'action', 'valid action', ['accept', 'decline', 'withdraw', 'donated']);
    await db.transaction(async (query) => {
      const [found] = await query('SELECT request_id FROM offers WHERE id = $1', [v.id(params.id)]);
      // Lock the request first, as addOffer does, so two actions can never wait for each other.
      const [request] = found ? await query('SELECT * FROM requests WHERE id = $1 FOR UPDATE', [found.requestId]) : [];
      const [offer] = found ? await query('SELECT o.*, u.name FROM offers o JOIN users u ON u.id = o.donor_id WHERE o.id = $1', [v.id(params.id)]) : [];
      const isOwner = request && request.userId === user.id;
      const isDonor = offer && offer.donorId === user.id;
      if (!isOwner && !isDonor) throw new v.HttpError(404, 'Not found.');
      if (request.status !== 'Open') throw new v.HttpError(409, 'This request is closed.');
      const link = `/request/${request.id}`;
      const other = isOwner ? offer.donorId : request.userId;
      const set = (status) => query('UPDATE offers SET status = $1 WHERE id = $2', [status, offer.id]);

      if (action === 'accept' || action === 'decline') {
        // Whoever was asked is the one who answers.
        const answers = offer.origin === 'donor' ? isOwner : isDonor;
        if (!answers || offer.status !== 'Pending') throw new v.HttpError(409, 'There is nothing to answer here any more.');
        await set(action === 'accept' ? 'Accepted' : 'Declined');
        await notify(query, other, action === 'accept' ? 'You are connected' : 'Offer declined',
          action === 'accept' ? `${shortName(user.name)} said yes. You can now chat and call.` : 'Thank you. This time another arrangement was made.',
          action === 'accept' ? `/chat/${offer.id}` : link);
      } else if (action === 'withdraw') {
        if (!['Pending', 'Accepted'].includes(offer.status)) throw new v.HttpError(409, 'This can no longer be withdrawn.');
        await set('Withdrawn');
        await notify(query, other, 'Plans changed', `${shortName(user.name)} can no longer go ahead.`, link);
      } else {
        if (!isOwner || offer.status !== 'Accepted') throw new v.HttpError(409, 'Only the person who asked can confirm a donation, after accepting the donor.');
        const units = v.integer(body.units ?? 1, 'Units', 1, 4);
        await query(`UPDATE offers SET status = 'Donated', units = $1, donated_on = $2 WHERE id = $3`, [units, v.day(), offer.id]);
        await query('UPDATE users SET last_donation = $1 WHERE id = $2', [v.day(), offer.donorId]);
        await notify(query, offer.donorId, 'Thank you for donating', `Your donation at ${request.hospital} was confirmed.`, '/history');
        const [{ given }] = await query(`SELECT COALESCE(SUM(units), 0)::int AS given FROM offers WHERE request_id = $1 AND status = 'Donated'`, [request.id]);
        if (given >= request.units) {
          await query(`UPDATE requests SET status = 'Fulfilled', closed_at = NOW() WHERE id = $1`, [request.id]);
          const freed = await query(`UPDATE offers SET status = 'Withdrawn' WHERE request_id = $1 AND status IN ('Pending', 'Accepted') RETURNING donor_id`, [request.id]);
          for (const row of freed) await notify(query, row.donorId, 'All units found', `The request at ${request.hospital} is complete. Thank you for being ready.`, link);
        }
      }
    });
    res.json({ ok: true });
  }));

  // ─── Chat ──────────────────────────────────────────────────

  router.get('/chats', wrap(async ({ user }, res) => {
    const rows = await db.query(`SELECT o.id, o.status, r.id AS request_id, r.hospital, r.blood_group, r.user_id = $1 AS own,
        p.id AS person_id, p.name, m.body AS last_message, COALESCE(m.created_at, o.created_at) AS last_at,
        (SELECT COUNT(*)::int FROM messages x WHERE x.offer_id = o.id AND x.sender_id <> $1 AND NOT x.is_read) AS unread
      FROM offers o JOIN requests r ON r.id = o.request_id
      JOIN users p ON p.id = CASE WHEN r.user_id = $1 THEN o.donor_id ELSE r.user_id END
      LEFT JOIN LATERAL (SELECT body, created_at FROM messages WHERE offer_id = o.id ORDER BY id DESC LIMIT 1) m ON TRUE
      WHERE (o.donor_id = $1 OR r.user_id = $1) AND (o.status IN ('Accepted', 'Donated') OR m.body IS NOT NULL)
      ORDER BY last_at DESC LIMIT 100`, [user.id]);
    res.json(rows);
  }));

  async function chatFor(offerId, user) {
    const chat = await db.one(`SELECT o.id, o.status, r.id AS request_id, r.hospital, r.blood_group, r.status AS request_status, p.id AS person_id, p.name,
        CASE WHEN o.status IN ('Accepted', 'Donated') THEN p.phone END AS phone,
        o.status IN ('Accepted', 'Donated') AS can_write
      FROM offers o JOIN requests r ON r.id = o.request_id
      JOIN users p ON p.id = CASE WHEN r.user_id = $2 THEN o.donor_id ELSE r.user_id END
      WHERE o.id = $1 AND (o.donor_id = $2 OR r.user_id = $2)
        AND (o.status IN ('Accepted', 'Donated') OR EXISTS (SELECT 1 FROM messages m WHERE m.offer_id = o.id))`, [v.id(offerId), user.id]);
    if (!chat) throw new v.HttpError(404, 'This conversation is not open.');
    if (await db.one('SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)', [user.id, chat.personId])) {
      Object.assign(chat, { canWrite: false, phone: null });
    }
    return chat;
  }

  router.get('/chats/:id', wrap(async ({ params, user }, res) => {
    const chat = await chatFor(params.id, user);
    await db.query('UPDATE messages SET is_read = TRUE WHERE offer_id = $1 AND sender_id <> $2 AND NOT is_read', [chat.id, user.id]);
    const messages = await db.query(`SELECT * FROM (SELECT id, sender_id = $2 AS mine, body, is_read, created_at FROM messages
      WHERE offer_id = $1 ORDER BY id DESC LIMIT 200) m ORDER BY id`, [chat.id, user.id]);
    res.json({ ...chat, messages });
  }));

  router.post('/chats/:id', limits.message, wrap(async ({ body, params, user }, res) => {
    const chat = await chatFor(params.id, user);
    if (!chat.canWrite) throw new v.HttpError(409, 'This conversation has ended.');
    const [row] = await db.query(`INSERT INTO messages (offer_id, sender_id, body) VALUES ($1, $2, $3) RETURNING id, TRUE AS mine, body, is_read, created_at`,
      [chat.id, user.id, v.text(body, 'body', 'Message', { max: 1000 })]);
    res.status(201).json(row);
  }));

  // ─── Home, history, notifications ──────────────────────────

  const counts = (user) => db.one(`SELECT
      (SELECT COUNT(*)::int FROM notifications WHERE user_id = $1 AND NOT is_read) AS notifications,
      (SELECT COUNT(*)::int FROM messages m JOIN offers o ON o.id = m.offer_id JOIN requests r ON r.id = o.request_id
        WHERE NOT m.is_read AND m.sender_id <> $1 AND (o.donor_id = $1 OR r.user_id = $1)) AS messages`, [user.id]);

  router.get('/counts', wrap(async ({ user }, res) => res.json(await counts(user))));

  router.get('/home', wrap(async ({ user }, res) => {
    const [others, own, totals] = await Promise.all([nearby(user, 20), mine(user), db.one(`SELECT
      (SELECT COALESCE(SUM(units), 0)::int FROM offers WHERE donor_id = $1 AND status = 'Donated') AS units_given,
      (SELECT COUNT(*)::int FROM users u WHERE u.id <> $1 AND ${readySql(2)} AND km_between($3, $4, u.lat, u.lng) <= 50) AS donors_nearby`,
    [user.id, v.day(), user.lat, user.lng])]);
    res.json({ ...totals, nearby: others.filter((r) => r.compatible && r.km <= 100).slice(0, 5), mine: own.filter((r) => r.status === 'Open' && !r.expired).slice(0, 3) });
  }));

  router.get('/history', wrap(async ({ user }, res) => {
    const select = (where) => db.query(`SELECT o.id, r.id AS request_id, r.hospital, r.city, r.blood_group, o.units, o.donated_on, p.name
      FROM offers o JOIN requests r ON r.id = o.request_id JOIN users p ON p.id = CASE WHEN r.user_id = $1 THEN o.donor_id ELSE r.user_id END
      WHERE o.status = 'Donated' AND ${where} ORDER BY o.donated_on DESC, o.id DESC LIMIT 200`, [user.id]);
    const [donated, received] = await Promise.all([select('o.donor_id = $1'), select('r.user_id = $1')]);
    res.json({ donated, received });
  }));

  router.get('/notifications', wrap(async ({ user }, res) => {
    res.json(await db.query('SELECT id, title, body, link, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 50', [user.id]));
  }));
  router.post('/notifications/read', wrap(async ({ user }, res) => {
    await db.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND NOT is_read', [user.id]);
    res.json({ ok: true });
  }));

  return router;
};
