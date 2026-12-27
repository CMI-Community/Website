import {programs} from "../welcome/programs";
import { listSeries, getEventSeriesMemberships } from "../community-content/content-repository.server";
import { listArchiveEvents } from "../community-content/archive-repository.server";
import { listEvents } from "../activities/event-repository.server";

export async function captureCatalog(env: CloudflareEnv) {
  const [series, managed, links, legacy, types] = await Promise.all([
    listSeries(env.DB), listEvents(env.DB), getEventSeriesMemberships(env.DB),
    listArchiveEvents(env).catch(() => null),
    env.DB.prepare("SELECT DISTINCT type FROM content_entries ORDER BY type").all<{type:string}>(),
  ]);
  const memberships = new Map(links.map(x => [x.eventId, x.seriesId]));
  const byName = new Map(series.map(x => [x.name, x.id]));
  const events = [
    ...managed.map(e => ({ id: "event:" + e.id, name: e.title, date: e.timePrecision === "backfill_placeholder" ? "" : e.eventDate,
      category: e.category, issue: e.series?.issue ?? null, seriesId: memberships.has(e.id) ? memberships.get(e.id) : byName.get(e.series?.name ?? "") ?? null })),
    ...(legacy ?? []).map(e => ({ id: "archive:" + e.id, name: e.title, date: e.eventTime || e.publishedDate || "",
      category: e.category, issue: e.series.issue ?? null, seriesId: e.seriesId ?? byName.get(e.series.name) ?? null })),
  ];
  const containers=containersFor(types.results);
  return { version: 1, archiveAvailable: legacy !== null, containers,
    series:[...series.map(({id,name}) => ({id,name})),...Object.entries(programs).map(([slug,p])=>({id:"program:"+slug,name:p.name.zh}))], events,
    categories: [...new Set(events.map(e => e.category).filter(Boolean))].sort() };
}

export function containersFor(types:{type:string}[]) {
  const kinds: Record<string,string> = {page:"页面", story:"故事", event:"活动",memory:"记忆",experiment:"实验", blog:"博客文章",photo:"照片",series:"系列栏目"};
  return [...new Set([...Object.keys(kinds), ...types.map(x => x.type)])].map(id => ({id,name:kinds[id] ?? id}));
}
