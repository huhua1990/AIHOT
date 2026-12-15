CREATE INDEX CONCURRENTLY IF NOT EXISTS distribution_drafts_status_created_idx ON distribution_drafts (status, created_at DESC);
