CREATE INDEX CONCURRENTLY IF NOT EXISTS nba_players_team_idx ON nba_players (team_id, ppg DESC NULLS LAST);
