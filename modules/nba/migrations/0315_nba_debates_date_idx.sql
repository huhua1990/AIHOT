CREATE INDEX CONCURRENTLY IF NOT EXISTS nba_debates_date_idx ON nba_fan_debates (debate_date DESC, generated_at DESC);
