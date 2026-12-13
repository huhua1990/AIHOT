CREATE TABLE IF NOT EXISTS reset_monitor_snapshots (
  product_key text PRIMARY KEY,
  schema_version integer NOT NULL DEFAULT 1,
  etag text,
  payload jsonb NOT NULL,
  upstream_checked_at timestamptz,
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_success_at timestamptz,
  consecutive_failures integer NOT NULL DEFAULT 0,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
