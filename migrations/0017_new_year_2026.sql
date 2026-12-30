-- Temporary participation tools for the Chiang Mai New Year's Eve gathering.
-- Private letters never reach this database. The photo key is private to the Worker.
CREATE TABLE nye_wall (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('photo','wish','grocery','chat','voice','sign','keyword')),
  author TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  price INTEGER CHECK (price IS NULL OR price >= 0),
  object_key TEXT UNIQUE,
  owner TEXT NOT NULL,
  visible INTEGER NOT NULL DEFAULT 0 CHECK (visible IN (0,1)),
  bought INTEGER NOT NULL DEFAULT 1 CHECK (bought IN (0,1)),
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  created_ms INTEGER NOT NULL,
  published_ms INTEGER,
  CHECK ((kind IN ('photo','voice')) = (object_key IS NOT NULL))
);
CREATE INDEX nye_wall_feed ON nye_wall(visible,kind,id DESC);
CREATE INDEX nye_wall_owner ON nye_wall(owner,id DESC);
CREATE UNIQUE INDEX nye_wall_signature ON nye_wall(owner,author) WHERE kind='sign';
CREATE INDEX nye_messages ON nye_wall(visible,published_ms DESC,id DESC) WHERE kind IN ('chat','voice');
CREATE TABLE nye_air (id INTEGER PRIMARY KEY AUTOINCREMENT, topic TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE nye_budget (scope TEXT PRIMARY KEY, amount INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE nye_pass (key_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE INDEX nye_pass_expiry ON nye_pass(expires);
-- One random receipt per finished skewer, no player identity or message data.
CREATE TABLE nye_roasts (receipt TEXT PRIMARY KEY) WITHOUT ROWID;
