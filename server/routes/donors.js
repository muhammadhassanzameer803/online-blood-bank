/** Finding donors, blocking people, and hospitals on the map. */
const express = require('express');
const db = require('../db');
const v = require('../validate');
const { GROUPS, donorsFor } = require('../blood');
const { readySql, notBlockedSql, shortName } = require('../donor');
const { wrap } = require('../auth');
const nearbyPlaces = require('../places');

/** Never returns a phone number, email or full name. */
const publicDonor = ({ name, km, ...rest }) => ({ ...rest, name: shortName(name), km: Math.max(1, Math.round(km)) });

module.exports = (limits) => {
  const router = express.Router();

  router.get('/donors', wrap(async ({ query, user }, res) => {
    const group = v.oneOf(query, 'group', 'blood group', GROUPS);
    const groups = query.exact === '1' ? [group] : donorsFor(group);
    const km = v.integer(query.km || 50, 'Distance', 1, 2000);
    const [lat, lng] = query.lat ? v.position(query, 2) : [user.lat, user.lng];
    const rows = await db.query(`SELECT * FROM (
        SELECT u.id, u.name, u.blood_group, u.city, u.lat, u.lng, km_between($1, $2, u.lat, u.lng) AS km,
          (SELECT COUNT(*)::int FROM offers o WHERE o.donor_id = u.id AND o.status = 'Donated') AS donations
        FROM users u
        WHERE u.blood_group = ANY($3) AND u.id <> $4 AND ${readySql(5)} AND ${notBlockedSql('u.id', 4)}) d
      WHERE km <= $6 ORDER BY (blood_group = $7) DESC, km, id LIMIT 200`, [lat, lng, groups, user.id, v.day(), km, group]);
    res.json(rows.map(publicDonor));
  }));

  router.get('/donors/:id', wrap(async ({ params, user }, res) => {
    const row = await db.one(`SELECT u.id, u.name, u.blood_group, u.city, u.lat, u.lng, u.created_at, km_between($1, $2, u.lat, u.lng) AS km,
        ${readySql(4)} AS can_donate,
        (SELECT COUNT(*)::int FROM offers o WHERE o.donor_id = u.id AND o.status = 'Donated') AS donations
      FROM users u WHERE u.id = $3 AND ${notBlockedSql('u.id', 5)}`, [user.lat, user.lng, v.id(params.id), v.day(), user.id]);
    if (!row) throw new v.HttpError(404, 'This donor is not available.');
    res.json(publicDonor(row));
  }));

  router.get('/blocks', wrap(async ({ user }, res) => {
    const rows = await db.query('SELECT u.id, u.name FROM blocks b JOIN users u ON u.id = b.blocked_id WHERE b.blocker_id = $1 ORDER BY u.name', [user.id]);
    res.json(rows.map((row) => ({ ...row, name: shortName(row.name) })));
  }));

  router.post('/blocks/:id', wrap(async ({ params, user }, res) => {
    const other = v.id(params.id);
    if (other === user.id) throw new v.HttpError(400, 'You cannot block yourself.');
    await db.transaction(async (query) => {
      await query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [user.id, other]);
      // Anything still open between the two ends here.
      await query(`UPDATE offers o SET status = 'Withdrawn' FROM requests r WHERE r.id = o.request_id AND o.status IN ('Pending', 'Accepted')
        AND ((o.donor_id = $1 AND r.user_id = $2) OR (o.donor_id = $2 AND r.user_id = $1))`, [user.id, other]);
    });
    res.json({ ok: true });
  }));

  router.delete('/blocks/:id', wrap(async ({ params, user }, res) => {
    await db.query('DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [user.id, v.id(params.id)]);
    res.json({ ok: true });
  }));

  router.get('/places', limits.places, wrap(async ({ query, user }, res) => {
    const [lat, lng] = query.lat ? v.position(query, 1) : [user.lat, user.lng].map((n) => Number(n.toFixed(1)));
    res.json(await nearbyPlaces(lat, lng));
  }));

  return router;
};
