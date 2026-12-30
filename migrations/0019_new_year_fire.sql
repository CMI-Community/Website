-- One ordered stream across the wall and both collections. Text and media stay
-- in their original tables, so withdrawing an item removes it everywhere.
ALTER TABLE nye_wall ADD COLUMN fire_key TEXT;
CREATE UNIQUE INDEX nye_wall_fire_key ON nye_wall(fire_key);
CREATE TABLE nye_fire (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK(kind IN ('photo','wish','grocery','voice','sign','keyword','memory','logo','roast','letter','footprint')),
  wall INTEGER UNIQUE,
  picture INTEGER UNIQUE,
  at_ms INTEGER NOT NULL,
  receipt TEXT UNIQUE,
  owner TEXT,
  author TEXT NOT NULL DEFAULT '',
  visible INTEGER NOT NULL DEFAULT 1,
  points INTEGER NOT NULL DEFAULT 0,
  until_ms INTEGER NOT NULL DEFAULT 0,
  CHECK ((kind IN ('letter','footprint')) = (owner IS NOT NULL))
);
CREATE INDEX nye_fire_feed ON nye_fire(visible,id DESC);

CREATE VIEW nye_public_fire AS
  SELECT f.id,f.kind,f.at_ms AS at,coalesce(f.wall,f.picture) AS ref,
         coalesce(w.author,p.author,f.author) AS author,coalesce(w.body,p.body,'') AS body,
         coalesce(w.detail,'') AS detail
  FROM nye_fire f
  LEFT JOIN nye_wall w ON w.id=f.wall
  LEFT JOIN nye_pictures p ON p.id=f.picture
  WHERE f.visible=1 AND (f.wall IS NULL OR w.visible=1) AND (f.picture IS NULL OR p.state='public');
