import { linkedPlaces } from "../modules/places/store.server";
import { Navigation } from "../modules/welcome/Navigation";
import { useReadingLinks } from "../modules/welcome/reading-links";
import { linkWindow } from "../modules/welcome/interaction";
import { data } from "react-router";
import type { Route } from "./+types/event-detail";
import { cloudflareContext } from "../shared/cloudflare-context";
import { getPublicEvent } from "../modules/activities/event-public";
import { listEventBlogPosts } from "../modules/blog/blog-repository.server";
import { BlogLinks } from "../modules/blog/BlogLinks";
import "../modules/blog/blog.css";
import "../modules/activities/admin.css";
export const headers = () => ({ "Cache-Control": "no-store, max-age=0" });
export function meta({ loaderData: loaded }: Route.MetaArgs) {
  return [
    {
      title: loaded?.event
        ? `${loaded.event.title}｜CMI Community`
        : "活动不可用｜CMI Community",
    },
    {
      name: "description",
      content: loaded?.event?.summary ?? "活动不存在或尚未公开。",
    },
  ];
}
export async function loader({ params, context }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const event = await getPublicEvent(env.DB, params.id!);
  if (!event) throw data("活动不存在或尚未公开。", { status: 404 });
  return { event, locations: await linkedPlaces(env.DB,"event",event.id), blogs: await listEventBlogPosts(env.DB, { kind: "managed", id: event.id }) };
}
export default function EventDetail({ loaderData }: Route.ComponentProps) {
  const { event, blogs } = loaderData;
  const { en, link } = useReadingLinks();
  return (
    <><Navigation lang={en ? "en" : "zh"} current="event"
      parentSeries={event.seriesUrl && event.series ? { name: event.series.name, href: link(event.seriesUrl) } : undefined} />
    <main className="public-event">
      <article>
        <p className="event-admin__eyebrow">{event.category}</p>
        <h1>{event.title}</h1>
        <p className="public-event__time">
          {event.dateLabel}
          {event.timeLabel && <> · {event.timeLabel}</>}
        </p>
        {event.location && <p>地点：{event.location}</p>}
        {loaderData.locations.length>0&&<p>{en?"On the map":"社区地图"} · {loaderData.locations.map(p=><a key={p.id} href={link("/map/"+p.id)}>{p.title} ↗ </a>)}</p>}
        <p className="public-event__summary">{event.summary}</p>
        <img
          src={event.poster.url}
          width={event.poster.width}
          height={event.poster.height}
          alt={event.posterAlt ?? `${event.title}海报`}
        />
        <p>发起／组织：{event.initiator}</p>
        {event.series && (
          <p>
            {event.seriesUrl ? <a href={link(event.seriesUrl)}>{event.series.name}</a> : event.series.name}
            {event.series.issue ? ` · 第 ${event.series.issue} 期` : ""}
          </p>
        )}
        <nav className="event-admin__actions">
          {event.registrationUrl && (
            <a
              className="event-admin__primary"
              data-cmi-register="" href={event.registrationUrl} {...linkWindow(event.registrationUrl)}
            >
              报名活动 ↗
            </a>
          )}
          {event.detailUrl && (
            <a href={event.detailUrl} {...linkWindow(event.detailUrl)}>
              查看原文 ↗
            </a>
          )}
          <a href={en ? "/#event-museum" : "/?lang=zh#event-museum"}>更多社区活动</a>
        </nav>
      </article>
      {blogs.length > 0 && <section aria-label="活动相关文章">
        <h2>活动相关文章</h2>
        <BlogLinks en={en} posts={blogs} />
      </section>}
    </main></>
  );
}
export function ErrorBoundary() {
  return (
    <><Navigation lang="zh" current="event" /><main className="public-event">
      <h1>活动暂不可用</h1>
      <p>这场活动不存在、尚未公开或已下架。</p>
    </main></>
  );
}
