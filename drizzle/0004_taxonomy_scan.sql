CREATE TABLE taxonomy_scan_limits (
  bucket TEXT PRIMARY KEY NOT NULL CHECK (bucket = 'google_taxonomy'),
  utc_day TEXT NOT NULL,
  attempts INTEGER NOT NULL CHECK (attempts BETWEEN 1 AND 24),
  last_run_ms INTEGER NOT NULL
);
