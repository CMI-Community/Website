-- Old rows retain their existing preview fallback. Keep a replacement history so
-- the historical same-origin proxy cannot republish a superseded legacy asset.
ALTER TABLE community_photos ADD COLUMN thumbnail_media_id TEXT REFERENCES event_media(media_id);
CREATE TABLE community_photo_replacements (
  photo_id TEXT NOT NULL REFERENCES community_photos(id),
  version INTEGER NOT NULL,
  media_id TEXT REFERENCES event_media(media_id),
  thumbnail_media_id TEXT REFERENCES event_media(media_id),
  legacy_full_path TEXT UNIQUE,
  legacy_thumbnail_path TEXT UNIQUE,
  replaced_at TEXT NOT NULL,
  PRIMARY KEY(photo_id,version)
);
