CREATE TABLE planner_reports (
  owner_key TEXT NOT NULL,
  report_id TEXT NOT NULL,
  snapshot TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  PRIMARY KEY (owner_key, report_id)
) WITHOUT ROWID;

CREATE INDEX planner_reports_recent ON planner_reports (owner_key, saved_at DESC, report_id);
