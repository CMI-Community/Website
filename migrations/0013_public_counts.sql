-- UTC daily counters only. No per-visitor or per-request data.
CREATE TABLE public_counts (
  day TEXT NOT NULL,
  environment TEXT NOT NULL,
  site TEXT NOT NULL,
  audience TEXT NOT NULL,
  page TEXT NOT NULL,
  source TEXT NOT NULL,
  action TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  contact_pages INTEGER NOT NULL DEFAULT 0 CHECK (contact_pages BETWEEN 0 AND total),
  PRIMARY KEY (day, environment, site, audience, page, source, action)
) WITHOUT ROWID;
