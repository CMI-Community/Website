-- Additive. No published content, gallery paths or public media IDs.
CREATE TABLE capture_inbox (
  owner TEXT NOT NULL REFERENCES auth_users(id),
  source TEXT NOT NULL, clip_id TEXT NOT NULL,
  manifest TEXT NOT NULL CHECK (json_valid(manifest)), digest TEXT NOT NULL,
  expected INTEGER NOT NULL CHECK (expected BETWEEN 1 AND 50),
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY(owner,source,clip_id)
);
CREATE INDEX capture_recent ON capture_inbox(owner,received_at DESC);
CREATE TABLE capture_parts (
  owner TEXT NOT NULL, source TEXT NOT NULL, clip_id TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 49),
  object_key TEXT, key_id TEXT NOT NULL,
  PRIMARY KEY(owner,source,clip_id,slot),
  FOREIGN KEY(owner,source,clip_id) REFERENCES capture_inbox(owner,source,clip_id)
);
