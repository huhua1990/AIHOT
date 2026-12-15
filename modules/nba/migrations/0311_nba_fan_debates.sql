CREATE TABLE IF NOT EXISTS nba_fan_debates (
  debate_id TEXT PRIMARY KEY,
  debate_date DATE NOT NULL,
  topic_title TEXT NOT NULL,
  context_tldr TEXT NOT NULL,
  side_a_label TEXT NOT NULL,
  side_a_args JSONB NOT NULL DEFAULT '[]'::jsonb,
  side_b_label TEXT NOT NULL,
  side_b_args JSONB NOT NULL DEFAULT '[]'::jsonb,
  votes_a INT NOT NULL DEFAULT 0,
  votes_b INT NOT NULL DEFAULT 0,
  related_story_id TEXT,
  quote_text TEXT,
  quote_author TEXT,
  quote_context TEXT,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
