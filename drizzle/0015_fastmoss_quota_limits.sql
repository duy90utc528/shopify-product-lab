CREATE TABLE fastmoss_quota_limits (
  bucket TEXT PRIMARY KEY NOT NULL CHECK (bucket = 'fastmoss_quota'),
  utc_day TEXT NOT NULL,
  attempts INTEGER NOT NULL CHECK (attempts BETWEEN 1 AND 10),
  last_run_ms INTEGER NOT NULL
);
