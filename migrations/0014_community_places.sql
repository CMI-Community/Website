-- Preserve the numeric IDs already used by Studio. Neither the sort order nor
-- a third-party POI identifier is a community place's identity.
CREATE TABLE community_places (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 180),
  category TEXT NOT NULL CHECK(category IN ('food','cafe','shop','life','outing')),
  google_id TEXT, photo TEXT, original_note TEXT NOT NULL DEFAULT '',
  lat REAL, lng REAL, point_source TEXT NOT NULL DEFAULT '',
  intro_zh TEXT NOT NULL, intro_en TEXT NOT NULL,
  tags TEXT NOT NULL CHECK(json_valid(tags) AND json_type(tags)='array'),
  terms TEXT NOT NULL CHECK(json_valid(terms) AND json_type(terms)='array'),
  recommendation TEXT NOT NULL DEFAULT '', recommendation_en TEXT NOT NULL DEFAULT '',
  met TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1,
  write_id TEXT, updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  CHECK ((lat IS NULL AND lng IS NULL) OR
    (lat IS NOT NULL AND lng IS NOT NULL AND lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180)),
  CHECK (length(coalesce(google_id,'')) > 0 OR lat IS NOT NULL)
);
CREATE TABLE place_links (
  place_id INTEGER NOT NULL REFERENCES community_places(id),
  event_id TEXT REFERENCES content_entries(id),
  photo_id TEXT REFERENCES community_photos(id),
  series_id TEXT REFERENCES community_series(id),
  CHECK ((event_id IS NOT NULL)+(photo_id IS NOT NULL)+(series_id IS NOT NULL)=1),
  UNIQUE(place_id,event_id), UNIQUE(place_id,photo_id), UNIQUE(place_id,series_id)
);
CREATE INDEX place_by_event ON place_links(event_id);
CREATE INDEX place_by_photo ON place_links(photo_id);
CREATE INDEX place_by_series ON place_links(series_id);

CREATE TABLE place_votes (
  place_id INTEGER NOT NULL REFERENCES community_places(id),
  voter TEXT NOT NULL,
  PRIMARY KEY(place_id,voter)
) WITHOUT ROWID;
CREATE TABLE place_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  place_id INTEGER NOT NULL REFERENCES community_places(id),
  name TEXT NOT NULL DEFAULT '' CHECK(length(name)<=32),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 800),
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1))
);
CREATE INDEX place_thread ON place_messages(place_id,hidden,id DESC);
CREATE TABLE place_limits (
  scope TEXT PRIMARY KEY, used INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX place_expiry ON place_limits(expires);
