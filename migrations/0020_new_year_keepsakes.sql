-- Capture time is the photographer's optional local calendar value, not a UTC instant.
-- Keep the server's receipt timestamp intact for aligning the live programme.
ALTER TABLE nye_wall ADD COLUMN taken_at TEXT;
ALTER TABLE nye_pictures ADD COLUMN taken_at TEXT;
-- Only the explicit public-letter endpoint populates these columns.
ALTER TABLE nye_fire ADD COLUMN letter_body TEXT;
ALTER TABLE nye_fire ADD COLUMN letter_year TEXT CHECK (letter_year IN ('2026','2027'));
CREATE INDEX nye_open_letters ON nye_fire(id DESC) WHERE visible=1 AND letter_body IS NOT NULL;

-- Replace the derived view only. Existing events and private letter signals are unchanged.
DROP VIEW nye_public_fire;
CREATE VIEW nye_public_fire AS
  SELECT f.id,f.kind,f.at_ms AS at,coalesce(f.wall,f.picture) AS ref,
         coalesce(w.author,p.author,f.author) AS author,
         coalesce(w.body,p.body,f.letter_body,'') AS body,
         coalesce(w.detail,f.letter_year,'') AS detail,
         coalesce(w.taken_at,p.taken_at) AS taken_at
  FROM nye_fire f
  LEFT JOIN nye_wall w ON w.id=f.wall
  LEFT JOIN nye_pictures p ON p.id=f.picture
  WHERE f.visible=1 AND (f.wall IS NULL OR w.visible=1) AND (f.picture IS NULL OR p.state='public');
