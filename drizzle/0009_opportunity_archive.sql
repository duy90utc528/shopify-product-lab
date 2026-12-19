ALTER TABLE opportunity_cases ADD COLUMN archived_at TEXT;
--> statement-breakpoint
DROP INDEX opportunity_cases_recent;
--> statement-breakpoint
CREATE INDEX opportunity_cases_recent
  ON opportunity_cases (owner_key, updated_at DESC, case_id) WHERE archived_at IS NULL;
--> statement-breakpoint
CREATE INDEX opportunity_cases_archive
  ON opportunity_cases (owner_key, archived_at DESC, case_id DESC) WHERE archived_at IS NOT NULL;
--> statement-breakpoint
ALTER TABLE opportunity_reviews ADD COLUMN action TEXT NOT NULL DEFAULT 'save'
  CHECK (action IN ('save', 'archive', 'restore'));
