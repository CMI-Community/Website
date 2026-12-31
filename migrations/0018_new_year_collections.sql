-- Collections have their own moderation, pagination and lifetime. No total or per-author quota.
CREATE TABLE nye_collections (
  kind TEXT PRIMARY KEY CHECK (kind IN ('memory','logo')),
  accepting INTEGER NOT NULL DEFAULT 1 CHECK (accepting IN (0,1))
);
INSERT INTO nye_collections(kind) VALUES ('memory'),('logo');
CREATE TABLE nye_pictures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL REFERENCES nye_collections(kind),
  owner TEXT NOT NULL,
  submission TEXT NOT NULL,
  object_key TEXT NOT NULL UNIQUE,
  author TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL CHECK (state IN ('pending','public','hidden')),
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (owner,submission)
);
CREATE INDEX nye_pictures_feed ON nye_pictures(kind,state,id DESC);
CREATE INDEX nye_pictures_owner ON nye_pictures(kind,owner,id DESC);
CREATE INDEX nye_pictures_all ON nye_pictures(kind,id DESC);
