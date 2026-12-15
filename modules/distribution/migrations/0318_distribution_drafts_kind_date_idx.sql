CREATE INDEX CONCURRENTLY IF NOT EXISTS distribution_drafts_kind_date_idx ON distribution_drafts (platform, kind, date_bj DESC);
