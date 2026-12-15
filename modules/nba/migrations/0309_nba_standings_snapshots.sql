CREATE TABLE IF NOT EXISTS nba_standings_snapshots (
  snapshot_date DATE NOT NULL,
  team_id TEXT NOT NULL REFERENCES nba_teams(team_id) ON DELETE CASCADE,
  conference TEXT NOT NULL,
  conf_rank INT NOT NULL,
  wins INT NOT NULL,
  losses INT NOT NULL,
  win_pct NUMERIC(5,3) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (snapshot_date, team_id)
);
