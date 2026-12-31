import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const persistTo = mkdtempSync(join(tmpdir(), "cmi-d1-migration-"));

function wrangler(args) {
  return execFileSync("npx", ["wrangler", ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, NO_COLOR: "1" },
  });
}

try {
  wrangler(["d1", "migrations", "apply", "DB", "--local", "--persist-to", persistTo]);
  const raw = wrangler([
    "d1",
    "execute",
    "DB",
    "--local",
    "--persist-to",
    persistTo,
    "--command",
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name; PRAGMA foreign_key_check;",
    "--json",
  ]);
  const result = JSON.parse(raw);
  const names = new Set(
    result.flatMap((entry) => entry.results ?? []).map((row) => row.name).filter(Boolean),
  );
  const required = [
    "nye_wall", "nye_air", "nye_roasts", "nye_fire", "nye_pass", "nye_budget", "nye_collections", "nye_pictures",
    "public_counts",
    "auth_users",
    "auth_sessions",
    "auth_accounts",
    "auth_verifications",
    "profiles",
    "user_roles",
    "invitations",
    "content_entries",
    "content_revisions",
    "media_assets",
    "project_archive_imports",
    "project_archive_entries",
    "project_archive_media",
    "audit_logs",
    "community_places", "place_votes", "place_limits", "place_messages", "place_links",
    "glass_items",
    "glass_upvotes",
    "glass_quotas",
    "cmi_feedback_ideas",
    "cmi_feedback_votes",
    "event_details",
    "event_media",
    "event_external_links",
    "integration_requests",
    "event_unpublish_records",
    "event_migration_records",
    "event_write_assertions",
    "integration_api_keys",
    "capture_inbox",
    "capture_parts",
    "event_admin_otp_sessions",
    "event_otp_send_limits",
    "community_series",
    "community_photos",
    "community_photo_replacements",
    "activity_series_memberships",
    "community_imports",
    "community_write_assertions",
    "legacy_event_overrides",
    "blog_authors",
    "blog_posts",
    "blog_short_links",
    "blog_revisions",
    "blog_revision_series",
    "blog_revision_events",
    "blog_revision_photos",
    "blog_images",
    "blog_revision_images",
    "blog_translation_chunks",
    "blog_translation_daily",
  ];
  const missing = required.filter((name) => !names.has(name));
  if (missing.length) throw new Error(`Missing D1 tables: ${missing.join(", ")}`);
  if (result[1]?.results?.length) throw new Error("D1 foreign key violations");
  const seed = JSON.parse(wrangler(["d1", "execute", "DB", "--local", "--persist-to", persistTo,
    "--command", "SELECT COUNT(*) total FROM event_details; SELECT COUNT(*) total FROM event_details WHERE time_precision='backfill_placeholder' AND event_date='2026-07-10' AND starts_at IS NULL AND ends_at IS NULL; SELECT COUNT(*) total FROM event_migration_records; SELECT COUNT(*) total FROM media_assets ma JOIN event_media em ON em.media_id=ma.id WHERE ma.status='pending' AND em.verified_at IS NULL; SELECT COUNT(*) total FROM user_roles WHERE user_id='event-migration-system';", "--json"]));
  if (seed.map(item => item.results[0].total).join(",") !== "10,2,10,10,0") throw new Error("Event migration seed or safe default mismatch");
  const columnsRaw = wrangler([
    "d1",
    "execute",
    "DB",
    "--local",
    "--persist-to",
    persistTo,
    "--command",
    "PRAGMA table_info(media_assets);",
    "--json",
  ]);
  const columns = new Set(
    JSON.parse(columnsRaw).flatMap((entry) => entry.results ?? []).map((row) => row.name),
  );
  for (const name of ["checksum_sha256", "source_system", "rights_status"]) {
    if (!columns.has(name)) throw new Error(`Missing media_assets column: ${name}`);
  }
  console.log(`D1 migration smoke passed with ${required.length} required tables.`);
} finally {
  rmSync(persistTo, { recursive: true, force: true });
}
