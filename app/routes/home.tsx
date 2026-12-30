import { Welcome } from "../modules/welcome/Welcome";
import { identity } from "../modules/welcome/programs";
import type { Route } from "./+types/home";
import { partitionActivities } from "../modules/activities/activity-catalog";
import { listPublicActivities } from "../modules/activities/event-public";
import { ActivityTimeline } from "../modules/activities/components/ActivityTimeline";
import { HomeMuseum } from "../modules/welcome/HomeMuseum";
import { cloudflareContext } from "../shared/cloudflare-context";
import "./home.css";

export function meta({ loaderData }: Route.MetaArgs) {
  const lang = loaderData?.zh ? "zh" : "en";
  const title = lang === "zh" ? "CMI Community｜清迈华人数字游民社区" : "CMI Community · Chiang Mai";
  return [
    { title },
    { name: "description", content: identity[lang] },
    { tagName: "link", rel: "canonical", href: "https://cmi.community/" },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "CMI Community" },
    { property: "og:title", content: title },
    { property: "og:description", content: identity[lang] },
    { property: "og:url", content: "https://cmi.community/" },
    { property: "og:image", content: "https://cmi.community/welcome/glass/share-v1.webp" },
    { name: "twitter:card", content: "summary_large_image" },
  ];
}

export const headers = () => ({ "Cache-Control": "no-store, max-age=0" });

export async function loader({ context, request }: Route.LoaderArgs) {
  const { env } = context.get(cloudflareContext);
  const requestedActivityTime = new URL(request.url).searchParams.get("__activityNow");
  const activityReferenceTime = env.APP_ENV === "development"
    && requestedActivityTime
    && Number.isFinite(Date.parse(requestedActivityTime))
    ? new Date(requestedActivityTime)
    : new Date();
  const activities = await listPublicActivities(env.DB);
  const activityLifecycle = partitionActivities(activities, activityReferenceTime);
  return {
    zh: new URL(request.url).searchParams.get("lang") === "zh",
    radioEnabled: (env.APP_ENV === "staging" && new URL(request.url).hostname === "staging.cmi.community")
      || (env.APP_ENV === "production" && new URL(request.url).hostname === "cmi.community"),
    initialNow: Date.now(),
    activityTimeline: {
      upcoming: activityLifecycle.upcoming,
      ongoing: activityLifecycle.ongoing,
      completed: activityLifecycle.completed,
    },
  };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const zh = loaderData.zh;
  return <Welcome lang={zh ? "zh" : "en"} initialNow={loaderData.initialNow} radioEnabled={loaderData.radioEnabled}>
    <div className="cmi-home-page">
      <section className="home-hero" id="events" aria-labelledby="activity-timeline-title">
        <ActivityTimeline {...loaderData.activityTimeline} zh={zh} />
      </section>

      <HomeMuseum kind="photo" zh={zh} />
      <HomeMuseum kind="event" zh={zh} />
    </div>
  </Welcome>;
}
