CREATE INDEX CONCURRENTLY IF NOT EXISTS nba_game_player_stats_player_idx ON nba_game_player_stats (player_id, created_at DESC);
