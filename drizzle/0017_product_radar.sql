CREATE TABLE product_radar_scans (
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  scope TEXT NOT NULL,
  observed_at TEXT NOT NULL,
  records TEXT NOT NULL,
  PRIMARY KEY(day, source, scope)
);

CREATE TABLE product_radar_schedule (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  enabled INTEGER NOT NULL DEFAULT 0,
  last_day TEXT,
  last_attempt TEXT,
  last_status TEXT NOT NULL DEFAULT '{}',
  lease TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0
);
INSERT INTO product_radar_schedule(id) VALUES (1);
