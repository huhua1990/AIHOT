CREATE TABLE IF NOT EXISTS leaderboard_snapshots (
  board_key text PRIMARY KEY,
  etag text,
  payload jsonb NOT NULL,
  raw_markdown text NOT NULL,
  upstream_updated_at text,
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_success_at timestamptz,
  consecutive_failures integer NOT NULL DEFAULT 0,
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
