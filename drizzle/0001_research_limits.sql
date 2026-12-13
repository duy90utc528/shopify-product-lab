CREATE TABLE research_limits (
  bucket TEXT PRIMARY KEY NOT NULL CHECK (bucket IN ('dataforseo','keywordtool','youtube','gsc')),
  utc_day TEXT NOT NULL,
  attempts INTEGER NOT NULL CHECK (attempts BETWEEN 1 AND 30),
  last_run_ms INTEGER NOT NULL
);
