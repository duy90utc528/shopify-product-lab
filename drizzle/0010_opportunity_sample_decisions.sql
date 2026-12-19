CREATE TABLE opportunity_sample_decisions (
  owner_key TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  case_id TEXT,
  case_revision INTEGER,
  case_title TEXT,
  reason TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (owner_key, revision),
  CHECK (
    (case_id IS NULL AND case_revision IS NULL AND case_title IS NULL)
    OR (case_id IS NOT NULL AND case_revision IS NOT NULL AND case_revision > 0 AND case_title IS NOT NULL)
  )
);
