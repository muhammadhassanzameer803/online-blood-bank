CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password      TEXT NOT NULL,
  recovery      TEXT NOT NULL,
  blood_group   TEXT NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  phone         TEXT NOT NULL,
  city          TEXT NOT NULL,
  -- Rounded to about one kilometre before it is stored: never someone's front door.
  lat           DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng           DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
  available     BOOLEAN NOT NULL DEFAULT TRUE,
  last_donation DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX users_group_idx ON users (blood_group) WHERE available;

-- Only a hash of the token is stored, so a leaked table cannot be used to sign in.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE requests (
  id           SERIAL PRIMARY KEY,
  user_id      INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  patient_name TEXT NOT NULL,
  blood_group  TEXT NOT NULL CHECK (blood_group IN ('A+','A-','B+','B-','AB+','AB-','O+','O-')),
  units        INT NOT NULL CHECK (units BETWEEN 1 AND 20),
  hospital     TEXT NOT NULL,
  city         TEXT NOT NULL,
  lat          DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng          DOUBLE PRECISION NOT NULL CHECK (lng BETWEEN -180 AND 180),
  -- False when only the city is known: lat and lng are then the city's centre, not the hospital.
  exact_place  BOOLEAN NOT NULL DEFAULT FALSE,
  urgency      TEXT NOT NULL CHECK (urgency IN ('Critical','Urgent','Planned')),
  needed_by    DATE NOT NULL,
  note         TEXT,
  status       TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','Fulfilled','Cancelled')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at    TIMESTAMPTZ
);
CREATE INDEX requests_open_idx ON requests (needed_by) WHERE status = 'Open';
CREATE INDEX requests_user_idx ON requests (user_id);

-- One row per donor and request, whether the donor offered or was asked.
CREATE TABLE offers (
  id         SERIAL PRIMARY KEY,
  request_id INT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  donor_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  origin     TEXT NOT NULL CHECK (origin IN ('donor','invite')),
  status     TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Accepted','Declined','Withdrawn','Donated')),
  units      INT CHECK (units BETWEEN 1 AND 4),
  donated_on DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, donor_id)
);
CREATE INDEX offers_donor_idx ON offers (donor_id);

CREATE TABLE messages (
  id         SERIAL PRIMARY KEY,
  offer_id   INT NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  sender_id  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX messages_offer_idx ON messages (offer_id, id);

CREATE TABLE notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  link       TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, id DESC);

CREATE TABLE blocks (
  blocker_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE rate_limits (
  key      TEXT PRIMARY KEY,
  hits     INT NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL
);

-- Kilometres between two points (haversine).
CREATE FUNCTION km_between(lat1 float8, lng1 float8, lat2 float8, lng2 float8) RETURNS float8
LANGUAGE sql IMMUTABLE AS $$
  SELECT 12742 * asin(sqrt(least(1,
    sin(radians(lat2 - lat1) / 2) ^ 2 +
    cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2)))
$$;
