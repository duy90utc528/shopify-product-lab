CREATE TABLE google_demand_limits (
  bucket TEXT PRIMARY KEY NOT NULL CHECK (bucket IN ('google_trending', 'google_planner')),
  utc_day TEXT NOT NULL,
  attempts INTEGER NOT NULL CHECK (attempts BETWEEN 1 AND 20),
  last_run_ms INTEGER NOT NULL
);
