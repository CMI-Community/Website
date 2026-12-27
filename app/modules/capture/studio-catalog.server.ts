import { programs } from "../welcome/programs";
import {
  listSeries,
  getEventSeriesMemberships,
  listPhotos,
} from "../community-content/content-repository.server";
import { listArchiveEvents } from "../community-content/archive-repository.server";
import { listEvents } from "../activities/event-repository.server";
import type { LinkOption } from "./library";
import { siteOptions } from "./library.server";

const site = "https://cmi.community";
const enc = encodeURIComponent;
interface Blog {
  id: string;
  short_id: number | null;
  live: number;
  title: string;
  summary: string;
  original: string | null;
  associations: string | null;
}
export type StudioOption = LinkOption & {
  text?: string;
  page?: string;
  status?: string;
  related?: string[];
};

// Only used by the authenticated editor. The phone catalog keeps its original, smaller scope.
export async function studioCatalog(
  env: CloudflareEnv,
): Promise<{ options: StudioOption[]; archiveAvailable: boolean }> {
  const [series, events, members, archive, photos, blogs, extra] = await Promise.all([
    listSeries(env.DB),
    listEvents(env.DB),
    getEventSeriesMemberships(env.DB),
    listArchiveEvents(env).catch(() => null),
    listPhotos(env.DB),
    env.DB.prepare(
      `SELECT b.id,l.short_id,r.id IS NOT NULL AS live,
      COALESCE(r.title,json_extract(b.draft_json,'$.title')) AS title,
      COALESCE(r.summary,json_extract(b.draft_json,'$.summary')) AS summary,
      CASE WHEN r.id IS NOT NULL THEN r.source_url ELSE b.draft_source_url END AS original,
      CASE WHEN r.id IS NOT NULL THEN
        (SELECT json_group_array(series_id) FROM blog_revision_series WHERE revision_id=r.id)
      ELSE json_extract(b.draft_json,'$.seriesIds') END AS associations
      FROM blog_posts b LEFT JOIN blog_revisions r ON r.post_id=b.id AND r.id=b.published_revision_id
      LEFT JOIN blog_short_links l ON l.post_id=b.id ORDER BY b.updated_at DESC`,
    ).all<Blog>(),
    siteOptions(env, true),
  ]);
  const groups = new Map(series.map((s) => [s.name, s.id]));
  const byEvent = new Map(members.map((m) => [m.eventId, m.seriesId]));
  const titles = new Map(series.map((s) => [s.id, s.name]));
  const options: StudioOption[] = [];
  for (const s of series)
    options.push({
      key: "series:" + s.id,
      kind: "栏目",
      title: s.name,
      text: s.description,
      status: s.status,
      page: s.status === "published" ? site + "/series/" + enc(s.slug) : undefined,
    });
  for (const [slug, p] of Object.entries(programs))
    options.push({
      key: "series:program:" + slug,
      kind: "栏目",
      title: p.name.zh,
      text: p.description.zh,
      page: site + "/programs/" + enc(slug),
    });
  for (const e of events) {
    const seriesId = byEvent.has(e.id) ? byEvent.get(e.id) : groups.get(e.series?.name ?? "");
    const date = e.timePrecision === "backfill_placeholder" ? "" : e.eventDate;
    options.push({
      key: "event:event:" + e.id,
      kind: "活动",
      title: e.title,
      text: e.summary,
      detail: [date, e.location, e.category, seriesId && titles.get(seriesId), e.initiator]
        .filter(Boolean)
        .join(" · "),
      related: seriesId ? ["series:" + seriesId] : [],
      status: e.status,
      image: "/api/v1/admin/media/" + enc(e.posterMediaId),
      href: e.detailUrl || undefined,
      page: e.status === "published" ? site + "/events/" + enc(e.id) : undefined,
    });
  }
  for (const p of archive ?? []) {
    const seriesId = p.seriesId ?? groups.get(p.series.name);
    options.push({
      key: "event:archive:" + p.id,
      kind: "活动",
      title: p.title,
      text: p.summary,
      status: p.status,
      detail: ["历史活动", p.eventTime || p.publishedDate, p.category, p.series.name, p.initiator]
        .filter(Boolean)
        .join(" · "),
      image:
        p.status === "published" && /^[\w.-]+$/.test(p.id) ? "/media/poster-colors/" + enc(p.id) : undefined,
      href: p.articleUrl || undefined,
      related: seriesId ? ["series:" + seriesId] : [],
    });
  }
  for (const p of photos)
    options.push({
      key: "photo:" + p.id,
      kind: "照片",
      title: p.alt || "未命名照片",
      status: p.status,
      detail: p.width + " × " + p.height,
      image: "/api/v1/admin/photos/" + enc(p.id) + "/image",
      related: [
        ...(p.seriesId ? ["series:" + p.seriesId] : []),
        ...(p.eventId ? ["event:event:" + p.eventId] : []),
      ],
    });
  for (const b of blogs.results)
    options.push({
      key: "blog:" + b.id,
      kind: "博客",
      title: b.title || "未命名文章",
      text: b.summary,
      status: b.live ? "published" : "draft",
      href: b.original || undefined,
      page: b.live && b.short_id ? site + "/b/" + b.short_id : undefined,
      related: (JSON.parse(b.associations || "[]") ?? []).map((id: string) => "series:" + id),
    });
  const categories = [
    ...new Set([...events, ...(archive ?? [])].map((e) => e.category).filter(Boolean)),
  ].sort();
  for (const c of categories) options.push({ key: "category:" + c, kind: "类别", title: c });
  return { options: [...options, ...extra], archiveAvailable: archive !== null };
}
