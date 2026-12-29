-- Daily UTC page-level report. Keep tests, browsers, bots and environments separate.
-- Suppress ratios when coverage is missing or inconsistent. No visitor-level joins.
WITH counts AS (
  SELECT day, environment, site, audience, page, source,
    SUM(CASE WHEN action='view' THEN total ELSE 0 END) AS views,
    SUM(contact_pages) AS contacted,
    SUM(CASE WHEN action='register' THEN total ELSE 0 END) AS registration_clicks
  FROM public_counts
  WHERE day>=date('now','-27 days') AND day<=date('now')
  GROUP BY day, environment, site, audience, page, source
)
SELECT *,
  CASE WHEN views>0 AND contacted<=views THEN ROUND(100.0*contacted/views, 1) END AS contact_percent
FROM counts ORDER BY day DESC, environment, site, audience, page, source;
