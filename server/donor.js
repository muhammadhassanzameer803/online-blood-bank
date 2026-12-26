/** Rules about donors shared by several routes. */
const config = require('./config');
const { day } = require('./validate');

/** When this person may give blood again. A blood bank still checks them before every donation. */
function eligibility({ lastDonation, available }) {
  let nextDonation = null;
  if (lastDonation) {
    const date = new Date(`${lastDonation}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + config.donationGapDays);
    nextDonation = date.toISOString().slice(0, 10);
  }
  const rested = !nextDonation || nextDonation <= day();
  return { nextDonation: rested ? null : nextDonation, canDonate: Boolean(available) && rested };
}

/** SQL twin of canDonate for the users table alias u. $n is today's date. */
const readySql = (n) => `u.available AND (u.last_donation IS NULL OR u.last_donation + ${config.donationGapDays} <= $${n}::date)`;
/** Hides people who blocked, or were blocked by, the user in $n. */
const notBlockedSql = (column, n) => `NOT EXISTS (SELECT 1 FROM blocks b WHERE
  (b.blocker_id = ${column} AND b.blocked_id = $${n}) OR (b.blocked_id = ${column} AND b.blocker_id = $${n}))`;

/** "Sara Malik" becomes "Sara M." until two people have agreed to talk. */
const shortName = (name) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest.at(-1)[0].toUpperCase()}.` : first;
};

module.exports = { eligibility, readySql, notBlockedSql, shortName };
