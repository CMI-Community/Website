import { Welcome } from "../modules/welcome/Welcome";
import { identity } from "../modules/welcome/programs";
import type { Route } from "./+types/home";
import { partitionActivities } from "../modules/activities/activity-catalog";
import { listPublicActivities, loadPublicPosterCatalog } from "../modules/activities/event-public";
import { ActivityTimeline } from "../modules/activities/components/ActivityTimeline";
import { CmiPosterWall } from "../modules/poster-wall/components/CmiPosterWall.jsx";
import { PhotoMuseum } from "../modules/photo-museum/components/PhotoMuseum";
import { loadMuseumPhotoCatalog } from "../modules/community-content/content-repository.server";
import { cloudflareContext } from "../shared/cloudflare-context";
import "../modules/poster-wall/components/cmi-poster-wall.css";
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
    { property: "og:image", content: "https://cmi.community/welcome/hero.webp" },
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
  const [photoResult, posterResult] = await Promise.allSettled([
    loadMuseumPhotoCatalog(env),
    loadPublicPosterCatalog(env),
  ]);
  // Event Museum assets are already public, versioned, and shared across
  // environments. Keeping this projection stable also makes local homepage
  // review useful without copying the complete poster archive into local R2.
  const posterAssetBase = "https://assets.cmi.community";
  const mergedEventPosters = posterResult.status === "fulfilled" ? posterResult.value.posters : [];

  return {
    zh: new URL(request.url).searchParams.get("lang") === "zh",
    activityTimeline: {
      upcoming: activityLifecycle.upcoming,
      ongoing: activityLifecycle.ongoing,
      completed: activityLifecycle.completed,
    },
    photoMuseum:
      photoResult.status === "fulfilled" && photoResult.value.length > 0
        ? {
            available: true as const,
            photos: photoResult.value,
            assetBase: "",
          }
        : { available: false as const, photos: [], assetBase: "" },
    eventMuseum:
      mergedEventPosters.length > 0
        ? {
            available: true as const,
            posters: mergedEventPosters,
            assetBase: `${posterAssetBase}/poster-wall/v1/posters/`,
          }
        : { available: false as const, posters: [], assetBase: "" },
  };
}

function MuseumUnavailable({ kind, zh }: { kind: "photo" | "event"; zh: boolean }) {
  return <div className="home-museum-unavailable" role="status">
    <p>{kind === "photo" ? "PHOTO MUSEUM" : "EVENT MUSEUM"}</p>
    <h2>{zh ? kind === "photo" ? "照片档案正在连接" : "海报档案正在连接" : "Archive temporarily unavailable"}</h2>
    <button type="button" onClick={() => window.location.reload()}>{zh ? "重新连接" : "Try again"}</button>
  </div>;
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const zh = loaderData.zh;
  return <Welcome lang={zh ? "zh" : "en"}>
    <div className="cmi-home-page">
      <section className="home-hero" id="events" aria-labelledby="activity-timeline-title">
        <ActivityTimeline {...loaderData.activityTimeline} zh={zh} />
        <p className="home-cooperation-entry">
          <a href="/series">{zh ? "按系列浏览活动" : "Browse all series"} →</a>
          <a href="/cooperation">{zh ? "活动合作须知" : "Event partnerships"} ↗</a>
        </p>
        <nav className="home-museum-entries" aria-label={zh ? "进入社区档案" : "CMI museums"}>
          <a href="#photo-museum">{zh ? "照片馆" : "Photo Museum"} ↓</a>
          <a href="#event-museum">{zh ? "海报馆" : "Event Museum"} ↓</a>
        </nav>
      </section>

      <section className="home-photo-section" id="photo-museum" aria-label={zh ? "照片馆" : "Photo Museum"}>
        {loaderData.photoMuseum.available ? (
          <PhotoMuseum zh={zh} photos={loaderData.photoMuseum.photos} assetBase={loaderData.photoMuseum.assetBase} />
        ) : (
          <MuseumUnavailable zh={zh} kind="photo" />
        )}
      </section>

      <section className="home-event-section" id="event-museum" aria-label={zh ? "海报馆" : "Event Museum"}>
        {loaderData.eventMuseum.available ? (
          <CmiPosterWall
            zh={zh}
            posters={loaderData.eventMuseum.posters}
            assetBase={loaderData.eventMuseum.assetBase}
            height="100svh"
            showCommunityLinks={false}
            className="cmi-poster-wall--homepage"
          />
        ) : (
          <MuseumUnavailable zh={zh} kind="event" />
        )}
      </section>
    </div>
  </Welcome>;
}
