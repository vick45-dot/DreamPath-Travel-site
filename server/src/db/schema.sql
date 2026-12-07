-- DreamPath Travel schema (PostgreSQL 14+). Safe to run repeatedly.
-- Money is stored as whole Kenya shillings (INTEGER).

CREATE TABLE IF NOT EXISTS users (
  user_id        BIGSERIAL PRIMARY KEY,
  full_name      TEXT NOT NULL,
  phone          TEXT NOT NULL UNIQUE,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL DEFAULT 'traveller' CHECK (role IN ('traveller','vendor','admin')),
  vendor_status  TEXT CHECK (vendor_status IN ('pending','approved','suspended')),
  business_name  TEXT,
  consent_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trips (
  trip_id         BIGSERIAL PRIMARY KEY,
  owner_id        BIGINT NOT NULL REFERENCES users(user_id),
  title           TEXT NOT NULL,
  destination     TEXT NOT NULL,
  dest_lat        DOUBLE PRECISION,
  dest_lng        DOUBLE PRECISION,
  departure_at    TIMESTAMPTZ NOT NULL,
  buffer_percent  INTEGER NOT NULL DEFAULT 0 CHECK (buffer_percent BETWEEN 0 AND 10),
  status          TEXT NOT NULL DEFAULT 'saving' CHECK (status IN ('saving','locked','cancelled')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trips_owner_idx ON trips(owner_id);

CREATE TABLE IF NOT EXISTS group_accounts (
  group_id          BIGSERIAL PRIMARY KEY,
  trip_id           BIGINT NOT NULL UNIQUE REFERENCES trips(trip_id) ON DELETE CASCADE,
  admin_id          BIGINT NOT NULL REFERENCES users(user_id),
  invite_code       TEXT NOT NULL UNIQUE,
  deposit_amount    INTEGER NOT NULL DEFAULT 0 CHECK (deposit_amount >= 0),
  deposit_deadline  TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS group_members (
  member_id  BIGSERIAL PRIMARY KEY,
  group_id   BIGINT NOT NULL REFERENCES group_accounts(group_id) ON DELETE CASCADE,
  user_id    BIGINT NOT NULL REFERENCES users(user_id),
  status     TEXT NOT NULL DEFAULT 'joined' CHECK (status IN ('joined','committed','pruned','left')),
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS group_messages (
  message_id  BIGSERIAL PRIMARY KEY,
  group_id    BIGINT NOT NULL REFERENCES group_accounts(group_id) ON DELETE CASCADE,
  user_id     BIGINT REFERENCES users(user_id),
  is_system   BOOLEAN NOT NULL DEFAULT FALSE,
  body        TEXT NOT NULL,
  sent_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS group_messages_group_idx ON group_messages(group_id, sent_at);

CREATE TABLE IF NOT EXISTS vendor_listings (
  listing_id   BIGSERIAL PRIMARY KEY,
  vendor_id    BIGINT NOT NULL REFERENCES users(user_id),
  type         TEXT NOT NULL CHECK (type IN ('stay','transport','activity')),
  name         TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  price        INTEGER NOT NULL CHECK (price >= 0),
  price_basis  TEXT NOT NULL DEFAULT 'per_person' CHECK (price_basis IN ('per_person','flat')),
  town         TEXT NOT NULL DEFAULT '',
  latitude     DOUBLE PRECISION NOT NULL,
  longitude    DOUBLE PRECISION NOT NULL,
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS itinerary_items (
  item_id      BIGSERIAL PRIMARY KEY,
  trip_id      BIGINT NOT NULL REFERENCES trips(trip_id) ON DELETE CASCADE,
  listing_id   BIGINT REFERENCES vendor_listings(listing_id),
  title        TEXT NOT NULL,
  type         TEXT NOT NULL DEFAULT 'other' CHECK (type IN ('stay','transport','activity','other')),
  latitude     DOUBLE PRECISION,
  longitude    DOUBLE PRECISION,
  start_at     TIMESTAMPTZ NOT NULL,
  end_at       TIMESTAMPTZ NOT NULL,
  quantity     INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unit_price   INTEGER NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  price_basis  TEXT NOT NULL DEFAULT 'per_person' CHECK (price_basis IN ('per_person','flat')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_at > start_at)
);
CREATE INDEX IF NOT EXISTS itinerary_trip_idx ON itinerary_items(trip_id, start_at);

-- Mutable record of an M-Pesa request in flight (STK Push deposit or B2C refund).
CREATE TABLE IF NOT EXISTS payment_requests (
  request_id      BIGSERIAL PRIMARY KEY,
  user_id         BIGINT NOT NULL REFERENCES users(user_id),
  trip_id         BIGINT NOT NULL REFERENCES trips(trip_id),
  kind            TEXT NOT NULL CHECK (kind IN ('deposit','refund')),
  amount          INTEGER NOT NULL CHECK (amount > 0),
  phone           TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','success','failed')),
  provider_ref    TEXT UNIQUE,
  mpesa_ref       TEXT,
  failure_reason  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS payment_requests_trip_idx ON payment_requests(trip_id, user_id);

-- Append-only contribution ledger. Deposits are positive; refunds and booking payments are negative.
CREATE TABLE IF NOT EXISTS transactions (
  txn_id      BIGSERIAL PRIMARY KEY,
  trip_id     BIGINT NOT NULL REFERENCES trips(trip_id),
  user_id     BIGINT REFERENCES users(user_id),
  type        TEXT NOT NULL CHECK (type IN ('deposit','refund','booking_payment')),
  amount      INTEGER NOT NULL CHECK (amount <> 0),
  mpesa_ref   TEXT UNIQUE,
  note        TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((type = 'deposit' AND amount > 0) OR (type <> 'deposit' AND amount < 0))
);
CREATE INDEX IF NOT EXISTS transactions_trip_idx ON transactions(trip_id, created_at);

CREATE OR REPLACE FUNCTION forbid_ledger_changes() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'The transactions ledger is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS transactions_no_update ON transactions;
CREATE TRIGGER transactions_no_update BEFORE UPDATE OR DELETE ON transactions
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_changes();

CREATE TABLE IF NOT EXISTS bookings (
  booking_id    BIGSERIAL PRIMARY KEY,
  trip_id       BIGINT NOT NULL REFERENCES trips(trip_id),
  item_id       BIGINT NOT NULL UNIQUE REFERENCES itinerary_items(item_id) ON DELETE CASCADE,
  listing_id    BIGINT NOT NULL REFERENCES vendor_listings(listing_id),
  vendor_id     BIGINT NOT NULL REFERENCES users(user_id),
  amount        INTEGER NOT NULL CHECK (amount >= 0),
  status        TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','declined')),
  requested_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS notifications (
  notification_id  BIGSERIAL PRIMARY KEY,
  user_id          BIGINT NOT NULL REFERENCES users(user_id),
  trip_id          BIGINT REFERENCES trips(trip_id),
  kind             TEXT NOT NULL,
  body             TEXT NOT NULL,
  dedupe_key       TEXT UNIQUE,
  read_at          TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, created_at DESC);

-- Vendor photos (added after the first release; safe to run repeatedly).
ALTER TABLE vendor_listings ADD COLUMN IF NOT EXISTS image_path TEXT;
