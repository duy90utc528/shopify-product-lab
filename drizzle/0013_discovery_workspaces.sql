CREATE TABLE discovery_workspaces (
  owner_key TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  snapshot TEXT NOT NULL CHECK (json_valid(snapshot)),
  saved_at TEXT NOT NULL,
  PRIMARY KEY (owner_key, workspace_id)
);

CREATE INDEX discovery_workspaces_owner_recent ON discovery_workspaces (owner_key, saved_at DESC, workspace_id);
