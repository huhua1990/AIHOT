CREATE INDEX CONCURRENTLY IF NOT EXISTS nba_games_date_idx ON nba_games (game_date_bj DESC, marquee_score DESC, tipoff_at ASC);
