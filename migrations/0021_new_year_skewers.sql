-- A single receipt owns the whole journey. Old receipts count as ungraded skewers.
ALTER TABLE nye_roasts ADD COLUMN result TEXT NOT NULL DEFAULT 'plain'
  CHECK(result IN ('gold','burnt','back','plain'));
ALTER TABLE nye_roasts ADD COLUMN recipe TEXT;
ALTER TABLE nye_roasts ADD COLUMN participant TEXT;
CREATE INDEX nye_skewer_log ON nye_fire(kind,visible,id DESC);

-- The public feed includes the cooking timeline, never a receipt or participant key.
DROP VIEW nye_public_fire;
CREATE VIEW nye_public_fire AS
  SELECT f.id,f.kind,f.at_ms AS at,coalesce(f.wall,f.picture) AS ref,
         coalesce(w.author,p.author,f.author) AS author,
         coalesce(w.body,p.body,f.letter_body,'') AS body,
         coalesce(w.detail,f.letter_year,'') AS detail,
         coalesce(w.taken_at,p.taken_at) AS taken_at,
         r.recipe AS recipe
  FROM nye_fire f
  LEFT JOIN nye_wall w ON w.id=f.wall
  LEFT JOIN nye_pictures p ON p.id=f.picture
  LEFT JOIN nye_roasts r ON f.kind='roast' AND r.receipt=substr(f.receipt,7)
  WHERE f.visible=1 AND (f.wall IS NULL OR w.visible=1) AND (f.picture IS NULL OR p.state='public');
