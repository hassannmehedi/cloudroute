CREATE TABLE IF NOT EXISTS parcels (
  tracking_id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  address TEXT NOT NULL,
  driver_name TEXT NOT NULL DEFAULT 'Unassigned',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','In Transit','Delivered','Failed')),
  proof_note TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS customer_email TEXT NOT NULL DEFAULT '';
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS customer_phone TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS delivery_events (
  id BIGSERIAL PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  tracking_id TEXT NOT NULL REFERENCES parcels(tracking_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('Pending','In Transit','Delivered','Failed')),
  proof_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS delivery_events_tracking_created_idx ON delivery_events(tracking_id, created_at DESC);

CREATE TABLE IF NOT EXISTS notification_log (
  id BIGSERIAL PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  tracking_id TEXT NOT NULL REFERENCES parcels(tracking_id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS notification_log_created_idx ON notification_log(created_at DESC);

CREATE TABLE IF NOT EXISTS notification_deliveries (
  id BIGSERIAL PRIMARY KEY,
  event_key TEXT NOT NULL,
  tracking_id TEXT NOT NULL REFERENCES parcels(tracking_id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email','sms')),
  recipient TEXT NOT NULL,
  provider_id TEXT NOT NULL DEFAULT '',
  delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending','sent','failed','skipped')),
  error_message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(event_key, channel)
);
CREATE INDEX IF NOT EXISTS notification_deliveries_created_idx ON notification_deliveries(created_at DESC);

CREATE TABLE IF NOT EXISTS driver_locations (
  driver_name TEXT PRIMARY KEY,
  tracking_id TEXT NOT NULL REFERENCES parcels(tracking_id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (accuracy >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS driver_locations_updated_idx ON driver_locations(updated_at DESC);
