CREATE TABLE opportunity_cases (
  owner_key TEXT NOT NULL,
  case_id TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  snapshot TEXT NOT NULL CHECK (json_valid(snapshot)),
  decision_state TEXT NOT NULL CHECK (decision_state IN ('stop','research','sample','organic')),
  write_id TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_key, case_id)
);
--> statement-breakpoint
CREATE INDEX opportunity_cases_recent ON opportunity_cases (owner_key, updated_at DESC);
--> statement-breakpoint
CREATE TABLE opportunity_reviews (
  owner_key TEXT NOT NULL,
  case_id TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  decision TEXT NOT NULL CHECK (json_valid(decision)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_key, case_id, revision)
);
