-- One-time backfill for the CMI venue, scoped to existing published events
-- with an explicit location. The legacy screening names it in its summary.
INSERT INTO place_links(place_id,event_id)
SELECT 1,c.id FROM content_entries c JOIN event_details d ON d.content_id=c.id
WHERE c.type='event' AND c.status='published'
  AND (lower(d.location) LIKE '%cmi studio%'
    OR (c.id='cmi-dinner-club-01-niulai-screening' AND lower(c.summary) LIKE '%cmi studio%'))
  AND EXISTS(SELECT 1 FROM community_places WHERE id=1 AND lower(title)='cmi studio');
