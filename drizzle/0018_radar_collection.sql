CREATE TABLE radar_runs (
  run_id TEXT PRIMARY KEY NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  lease TEXT,
  parser_version TEXT NOT NULL DEFAULT '',
  scheduled_at TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  budget_discovery_used INTEGER NOT NULL DEFAULT 0,
  budget_recheck_used INTEGER NOT NULL DEFAULT 0,
  summary_json TEXT NOT NULL DEFAULT '{}',
  error_code TEXT
);

CREATE INDEX idx_radar_runs_started ON radar_runs(started_at DESC);

CREATE TABLE radar_jobs (
  job_id TEXT PRIMARY KEY NOT NULL,
  run_id TEXT NOT NULL REFERENCES radar_runs(run_id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  job_kind TEXT NOT NULL,
  sector TEXT NOT NULL DEFAULT '',
  target_id TEXT,
  target_url TEXT,
  market TEXT NOT NULL DEFAULT 'US',
  data_scope TEXT NOT NULL DEFAULT 'market',
  adapter TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL DEFAULT 'manual',
  parser_version TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  reason_code TEXT,
  blocked_by_job_id TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  scheduled_at TEXT,
  attempted_at TEXT,
  started_at TEXT,
  finished_at TEXT,
  received_count INTEGER NOT NULL DEFAULT 0,
  accepted_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  rejected_count INTEGER NOT NULL DEFAULT 0,
  exact_counter_count INTEGER NOT NULL DEFAULT 0,
  missing_field_count INTEGER NOT NULL DEFAULT 0,
  http_status INTEGER,
  final_url TEXT,
  detail_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX idx_radar_jobs_run_source ON radar_jobs(run_id, source, status);
CREATE INDEX idx_radar_jobs_source_attempted ON radar_jobs(source, attempted_at DESC);

CREATE TABLE radar_entities (
  entity_uid TEXT PRIMARY KEY NOT NULL,
  source TEXT NOT NULL,
  market TEXT NOT NULL,
  data_scope TEXT NOT NULL,
  entity_kind TEXT NOT NULL,
  external_id TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  title TEXT NOT NULL,
  keyword TEXT NOT NULL DEFAULT '',
  creator_key TEXT,
  creator_name TEXT,
  seller_id TEXT,
  variant_id TEXT,
  published_at TEXT,
  first_seen_at TEXT NOT NULL,
  last_observed_at TEXT NOT NULL,
  last_attempt_at TEXT,
  last_success_at TEXT,
  last_comparable_day TEXT,
  last_recheck_status TEXT,
  last_recheck_at TEXT,
  latest_parser_version TEXT NOT NULL DEFAULT '',
  UNIQUE(source, market, data_scope, entity_kind, external_id)
);

CREATE INDEX idx_radar_entities_source_obs ON radar_entities(source, market, last_observed_at DESC);
CREATE INDEX idx_radar_entities_due ON radar_entities(source, last_recheck_at, last_observed_at);

CREATE TABLE radar_entity_discoveries (
  entity_uid TEXT NOT NULL REFERENCES radar_entities(entity_uid) ON DELETE CASCADE,
  sector TEXT NOT NULL,
  adapter TEXT NOT NULL,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  PRIMARY KEY(entity_uid, sector, adapter)
);

CREATE TABLE radar_observations (
  obs_id TEXT PRIMARY KEY NOT NULL,
  entity_uid TEXT NOT NULL REFERENCES radar_entities(entity_uid) ON DELETE CASCADE,
  run_id TEXT,
  job_id TEXT,
  source TEXT NOT NULL,
  market TEXT NOT NULL,
  data_scope TEXT NOT NULL,
  adapter TEXT NOT NULL,
  sector TEXT NOT NULL DEFAULT '',
  parser_version TEXT NOT NULL DEFAULT '',
  observed_at TEXT NOT NULL,
  ingested_at TEXT NOT NULL,
  time_precision TEXT NOT NULL DEFAULT 'timestamp',
  day_utc TEXT NOT NULL,
  report_period_start TEXT,
  report_period_end TEXT,
  report_timezone TEXT,
  metric TEXT NOT NULL,
  subject TEXT NOT NULL,
  basis TEXT NOT NULL DEFAULT 'unknown',
  raw_label TEXT,
  exact_value INTEGER,
  precision TEXT NOT NULL,
  missing_reason TEXT,
  currency TEXT,
  price_minor INTEGER,
  price_role TEXT,
  comments INTEGER,
  file_hash TEXT,
  revision INTEGER NOT NULL DEFAULT 1,
  quarantined INTEGER NOT NULL DEFAULT 0,
  quarantine_reason TEXT
);

CREATE INDEX idx_radar_obs_entity_time ON radar_observations(entity_uid, day_utc, observed_at);
CREATE INDEX idx_radar_obs_source_day ON radar_observations(source, day_utc);
CREATE INDEX idx_radar_obs_job ON radar_observations(job_id);
CREATE INDEX idx_radar_obs_parser ON radar_observations(parser_version, quarantined);

CREATE TABLE radar_batch_receipts (
  batch_key TEXT PRIMARY KEY NOT NULL,
  job_id TEXT NOT NULL,
  batch_seq INTEGER NOT NULL,
  payload_hash TEXT NOT NULL,
  result_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE radar_links (
  link_id TEXT PRIMARY KEY NOT NULL,
  listing_uid TEXT NOT NULL REFERENCES radar_entities(entity_uid) ON DELETE CASCADE,
  video_uid TEXT NOT NULL REFERENCES radar_entities(entity_uid) ON DELETE CASCADE,
  relation TEXT NOT NULL,
  evidence_url TEXT,
  confirmed_at TEXT,
  promotion_status TEXT NOT NULL DEFAULT 'unknown',
  source TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(listing_uid, video_uid, relation)
);

CREATE INDEX idx_radar_links_listing ON radar_links(listing_uid);
CREATE INDEX idx_radar_links_video ON radar_links(video_uid);

CREATE TABLE radar_watchlist (
  cohort_id TEXT NOT NULL,
  entity_uid TEXT NOT NULL REFERENCES radar_entities(entity_uid) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  selection_reason TEXT NOT NULL,
  frozen INTEGER NOT NULL DEFAULT 1,
  d0_day TEXT NOT NULL,
  d0_precision TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  PRIMARY KEY(cohort_id, entity_uid)
);

CREATE INDEX idx_radar_watchlist_active ON radar_watchlist(active, cohort_id, position);

CREATE TABLE radar_source_state (
  source TEXT PRIMARY KEY NOT NULL,
  permission_status TEXT NOT NULL DEFAULT 'unknown',
  enabled INTEGER NOT NULL DEFAULT 1,
  last_attempt_at TEXT,
  last_attempt_day TEXT,
  last_success_at TEXT,
  last_success_day TEXT,
  last_status TEXT,
  last_reason TEXT,
  retry_after_ms INTEGER NOT NULL DEFAULT 0,
  budget_day TEXT,
  discovery_used INTEGER NOT NULL DEFAULT 0,
  recheck_used INTEGER NOT NULL DEFAULT 0
);

INSERT INTO radar_source_state(source, permission_status, enabled) VALUES
  ('shop', 'unknown', 1),
  ('tiktok', 'unknown', 1),
  ('youtube', 'restricted', 1),
  ('local_report', 'unknown', 1),
  ('community', 'allowed', 1);

CREATE TABLE radar_file_imports (
  import_id TEXT PRIMARY KEY NOT NULL,
  source_kind TEXT NOT NULL,
  account_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_hash TEXT NOT NULL,
  report_period_start TEXT,
  report_period_end TEXT,
  report_timezone TEXT,
  import_mode TEXT NOT NULL,
  status TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  rows_total INTEGER NOT NULL DEFAULT 0,
  rows_accepted INTEGER NOT NULL DEFAULT 0,
  rows_rejected INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  error_line INTEGER,
  imported_at TEXT NOT NULL
);

CREATE INDEX idx_radar_file_imports_lookup ON radar_file_imports(source_kind, account_key, file_hash);

CREATE TABLE radar_legacy_migrated (
  scan_key TEXT PRIMARY KEY NOT NULL,
  observed_at TEXT NOT NULL,
  migrated_at TEXT NOT NULL
);

CREATE TABLE radar_chrome_sessions (
  session_id TEXT PRIMARY KEY NOT NULL,
  run_id TEXT NOT NULL REFERENCES radar_runs(run_id) ON DELETE CASCADE,
  workspace_instance TEXT NOT NULL,
  tab_origin TEXT NOT NULL,
  status TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
