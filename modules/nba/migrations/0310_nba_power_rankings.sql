CREATE TABLE IF NOT EXISTS nba_power_rankings (
  week_key TEXT NOT NULL,
  rank INT NOT NULL,
  prev_rank INT,
  team_id TEXT NOT NULL REFERENCES nba_teams(team_id) ON DELETE CASCADE,
  tier TEXT NOT NULL,
  blurb_zh TEXT NOT NULL,
  mvp_rank INT,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (week_key, team_id)
);
