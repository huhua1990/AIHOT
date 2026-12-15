CREATE TABLE IF NOT EXISTS nba_games (
  game_id TEXT PRIMARY KEY,
  season TEXT NOT NULL,
  season_type TEXT NOT NULL DEFAULT 'regular',
  game_date_bj DATE NOT NULL,
  tipoff_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL,
  period INT,
  clock TEXT,
  home_team_id TEXT NOT NULL REFERENCES nba_teams(team_id),
  away_team_id TEXT NOT NULL REFERENCES nba_teams(team_id),
  home_score INT,
  away_score INT,
  quarter_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  marquee_score INT NOT NULL DEFAULT 50,
  game_score INT,
  venue TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
