-- Daily autopilot runs, ranked physical product cards, Trends attachments, and Muse/agent writeback insights.
CREATE TABLE IF NOT EXISTS autopilot_runs (
  run_id TEXT PRIMARY KEY NOT NULL,
  run_day TEXT NOT NULL,
  trigger_kind TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  sources_json TEXT NOT NULL,
  summary_json TEXT,
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS autopilot_candidates (
  run_id TEXT NOT NULL,
  candidate_key TEXT NOT NULL,
  rank INTEGER NOT NULL,
  product_name TEXT NOT NULL,
  primary_keyword TEXT NOT NULL,
  sector TEXT NOT NULL,
  score INTEGER NOT NULL,
  confidence TEXT NOT NULL,
  verdict TEXT NOT NULL,
  card_json TEXT NOT NULL,
  trends_json TEXT,
  agent_insight_json TEXT,
  price_usd REAL,
  opportunity_id TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (run_id, candidate_key),
  FOREIGN KEY (run_id) REFERENCES autopilot_runs(run_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_autopilot_runs_day
  ON autopilot_runs (run_day DESC, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_autopilot_candidates_rank
  ON autopilot_candidates (run_id, rank ASC);
