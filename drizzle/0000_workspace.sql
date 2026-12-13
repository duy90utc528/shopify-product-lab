CREATE TABLE workspaces (
  owner_key TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  snapshot TEXT NOT NULL CHECK (json_valid(snapshot)),
  write_id TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE workspace_events (
  owner_key TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  updated_at TEXT NOT NULL,
  product_count INTEGER NOT NULL CHECK (product_count BETWEEN 1 AND 250),
  PRIMARY KEY (owner_key, revision)
);
