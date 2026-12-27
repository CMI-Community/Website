-- All identifiers are generated or checked by the Worker. No visitor IP,
-- raw source files, AI transcript or private draft is stored in these rows.
CREATE TABLE glass_items (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK(kind IN ('work','prop','ai')),
  name TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  slot TEXT NOT NULL DEFAULT '',
  creator TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'public' CHECK(status IN ('public','hidden')),
  votes INTEGER NOT NULL DEFAULT 0 CHECK(votes >= 0),
  created INTEGER NOT NULL,
  UNIQUE(creator,kind,fingerprint)
);
CREATE INDEX glass_feed ON glass_items(status,kind,seq DESC);
CREATE INDEX glass_library ON glass_items(status,seq DESC) WHERE kind <> 'work';
CREATE UNIQUE INDEX glass_ai_unique ON glass_items(name,slot) WHERE kind='ai' AND status='public';
CREATE TABLE glass_upvotes (
  work TEXT NOT NULL REFERENCES glass_items(id) ON DELETE CASCADE,
  voter TEXT NOT NULL,
  PRIMARY KEY(work,voter)
) WITHOUT ROWID;
CREATE TRIGGER glass_vote_count AFTER INSERT ON glass_upvotes
BEGIN UPDATE glass_items SET votes=votes+1 WHERE id=NEW.work; END;
CREATE TABLE glass_quotas (
  bucket TEXT PRIMARY KEY, expires INTEGER NOT NULL, used INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX glass_expiry ON glass_quotas(expires);
