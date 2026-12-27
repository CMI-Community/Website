-- Keep the signed capture manifest immutable. The editing layer is scoped to its owner.
CREATE TABLE capture_notes (
 owner TEXT NOT NULL, source TEXT NOT NULL, clip_id TEXT NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body)), revision INTEGER NOT NULL DEFAULT 1,
 updated TEXT NOT NULL,
 PRIMARY KEY (owner,source,clip_id),
 FOREIGN KEY (owner,source,clip_id) REFERENCES capture_inbox(owner,source,clip_id)
);
CREATE TABLE studio_items (
 owner TEXT NOT NULL REFERENCES auth_users(id), space TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('space','doc','version','asset','file')),
 id TEXT NOT NULL, parent TEXT NOT NULL DEFAULT '',
 body TEXT NOT NULL CHECK(json_valid(body)), revision INTEGER NOT NULL DEFAULT 1,
 updated TEXT NOT NULL, PRIMARY KEY(owner,space,kind,id)
);
CREATE INDEX studio_recent ON studio_items(owner,space,kind,parent,updated DESC);
