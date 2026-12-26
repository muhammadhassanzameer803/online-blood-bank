/** Input checks. Each returns a clean value or throws a readable 400. */
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (message) => { throw new HttpError(400, message); };

function text(body, field, label, { min = 1, max = 200, required = true } = {}) {
  const raw = body[field];
  if (raw !== undefined && raw !== null && typeof raw !== 'string') fail(`${label} must be text.`);
  // eslint-disable-next-line no-control-regex
  const value = (raw || '').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
  if (!value) { if (required) fail(`${label} is required.`); return null; }
  if (value.length < min) fail(`${label} must be at least ${min} characters.`);
  if (value.length > max) fail(`${label} must be ${max} characters or fewer.`);
  return value;
}
function oneOf(body, field, label, allowed) {
  if (!allowed.includes(body[field])) fail(`Choose a ${label}.`);
  return body[field];
}
function integer(value, label, min, max) {
  const n = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (!Number.isInteger(n) || n < min || n > max) fail(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
}
const id = (value) => integer(value, 'ID', 1, 2147483647);

function email(body) {
  const value = text(body, 'email', 'Email', { max: 254 }).toLowerCase();
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(value)) fail('Enter a valid email address.');
  return value;
}
function phone(body) {
  const value = text(body, 'phone', 'Phone number', { max: 20 });
  if (!/^\+?[\d\s()-]+$/.test(value) || value.replace(/\D/g, '').length < 10) fail('Enter a valid phone number, for example 0300 1234567.');
  return value;
}
const COMMON = new Set(['password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwerty123', 'iloveyou', '11111111', 'pakistan', 'pakistan123', 'bloodbank']);
function password(value) {
  if (typeof value !== 'string' || value.length < 8) fail('Password must be at least 8 characters.');
  if (value.length > 128) fail('Password must be 128 characters or fewer.');
  if (COMMON.has(value.toLowerCase())) fail('That password is too common. Choose another one.');
  return value;
}
function position(body, digits) {
  const [lat, lng] = [body.lat, body.lng].map(Number);
  if (body.lat == null || body.lng == null || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) fail('Choose a place on the map or a city.');
  return [Number(lat.toFixed(digits)), Number(lng.toFixed(digits))];
}
/** YYYY-MM-DD that really exists. */
function date(body, field, label, { required = true, min, max } = {}) {
  const value = text(body, field, label, { required, max: 10 });
  if (value === null) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== value) fail(`${label} must be a real date.`);
  if (min && value < min) fail(`${label} cannot be in the past.`);
  if (max && value > max) fail(`${label} is too far ahead.`);
  return value;
}
/** Today plus n days, on Pakistan time, where the app is used. */
const day = (n = 0) => new Date(Date.now() + 5 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

module.exports = { HttpError, text, oneOf, integer, id, email, phone, password, position, date, day };
