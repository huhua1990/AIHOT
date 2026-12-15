CREATE TABLE IF NOT EXISTS nba_game_ai_briefs (
  game_id TEXT NOT NULL REFERENCES nba_games(game_id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  headline TEXT NOT NULL,
  tldr TEXT NOT NULL,
  watch_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  turning_point TEXT,
  red_black_list JSONB NOT NULL DEFAULT '{}'::jsonb,
  fan_takeaway TEXT,
  model TEXT NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (game_id, kind)
);
