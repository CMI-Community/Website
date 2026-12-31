import { useLocation, type ShouldRevalidateFunctionArgs } from "react-router";
import { ArrowLeft, BookOpen, CalendarBlank, QrCode } from "@phosphor-icons/react/ssr";
import { Navigation } from "../modules/welcome/Navigation";
import { ComicReader, edition } from "../modules/new-year/Comics";
import { eventPath, images, useSeason } from "../modules/new-year/season";
import { Invitation } from "../modules/new-year/Invitation";
import type { Route } from "./+types/new-year";
import "../modules/new-year/festival.css";
import "../modules/new-year/issue.css";
import "../modules/new-year/live.css";
import "../modules/new-year/night.css";
import "../modules/new-year/roast.css";
import { cloudflareContext } from "../shared/cloudflare-context";
import { requireAdminPage } from "../modules/activities/admin.server";
import { Stage } from "../modules/new-year/Stage";
import { Hall, HostDesk } from "../modules/new-year/Hall";
import { CollectionPage } from "../modules/new-year/CollectionPage";
import "../modules/new-year/objects.css";
import "../modules/new-year/celebration.css";
import "../modules/new-year/pixel.css";
import { RadioProvider, FireRadio } from "../modules/new-year/FireRadio";
import { screens } from "../modules/new-year/live-model";

export function meta({ location }: Route.MetaArgs) {
  const zh = new URLSearchParams(location.search).get("lang") !== "en";
  const book = edition(location.search);
  const headline = book
    ? zh
      ? book.title
      : book.en
    : zh
      ? "CMI 社区跨年庆典 · 2026 → 2027"
      : "CMI New Year’s Celebration · 2026 → 2027";
  const params = new URLSearchParams(location.search);
  const paper = params.get("page") === "letter";
  const page = params.get("page");
  const section =
    page === "memory" || page === "photos"
      ? zh
        ? "跨年照片墙 · "
        : "New Year photo wall · "
      : page === "logo"
        ? zh
          ? "你的 CMI Logo 创作 · "
          : "CMI Logo art · "
        : "";
  const title =
    section + (paper ? (zh ? "跨年邀请函 · " : "Invitation · ") : "") + headline + " · CMI Community";
  const description = zh
    ? "2026，感谢有你。12 月 31 日，清迈现场与线上同步。把照片贴上跨年照片墙，围坐篝火夜聊，一起迎接 2027 年元旦。"
    : "Join CMI in Chiang Mai or online on 31 December. Share a photo on the New Year wall and gather by the fire to welcome 2027 together.";
  const canonical =
    "https://cmi.community" +
    eventPath +
    (paper || section
      ? "?page=" + (page === "memory" ? "photos" : page) + (zh ? "" : "&lang=en")
      : zh
        ? ""
        : "?lang=en");
  return [
    { title },
    ...(params.has("host") || params.has("screen") ? [{ name: "robots", content: "noindex,nofollow" }] : []),
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: canonical },
    { property: "og:title", content: title },
    { property: "og:type", content: paper || book ? "article" : "website" },
    { property: "og:description", content: description },
    { property: "og:url", content: canonical },
    {
      property: "og:image",
      content:
        "https://cmi.community" +
        images +
        (book ? "/books/" + book.number + "-cover.webp" : "/campfire.webp?v=2"),
    },
    { name: "twitter:card", content: "summary_large_image" },
  ];
}

export const headers = () => ({ "Cache-Control": "no-store" });
export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url),
    { env, ctx } = context.get(cloudflareContext);
  const host = url.searchParams.get("host") === "1";
  if (host) await requireAdminPage(request, env, ctx);
  const radio =
    (env.APP_ENV === "production" && url.hostname === "cmi.community") ||
    (env.APP_ENV === "staging" && url.hostname === "staging.cmi.community");
  return { initialNow: Date.now(), host, radio, origin: url.origin };
}
// Pagination only changes the image. A direct request still renders the exact page on the server.
export const shouldRevalidate = ({ nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) =>
  edition(nextUrl.search) ? false : defaultShouldRevalidate;

export default function NewYear({ loaderData }: Route.ComponentProps) {
  const { search } = useLocation();
  const zh = new URLSearchParams(search).get("lang") !== "en";
  const lang = zh ? "zh" : "en";
  const phase = useSeason(loaderData.initialNow);
  const closed = phase === "celebration" || phase === "archive";
  const book = edition(search);

  const params = new URLSearchParams(search);
  // Keep printed QR codes and links shared before the two albums merged.
  const scene =
    params.get("screen") === "basket"
      ? "schedule"
      : params.get("screen") === "memory"
        ? "photos"
        : screens.find((v) => v === params.get("screen"));
  const kind = params.get("page") === "photos" ? "memory" : params.get("page");
  const article = params.get("page") === "letter";
  const home = eventPath + (zh ? "" : "?lang=en");
  const { initialNow, host, radio, origin } = loaderData;
  return (
    <RadioProvider enabled={radio}>
      <div className="nye-issue" data-festive="true" lang={zh ? "zh-CN" : "en"}>
        {!scene && <FireRadio key={kind || book?.number || "hall"} zh={zh} floating />}
        {book ? (
          <ComicReader book={book} zh={zh} />
        ) : scene ? (
          <Stage zh={zh} host={host} initial={scene} origin={origin} initialNow={initialNow} />
        ) : (
          <>
            <Navigation lang={lang} current="newYear" />
            {host ? (
              <HostDesk zh={zh} />
            ) : kind === "memory" || kind === "logo" ? (
              <CollectionPage key={kind} kind={kind} zh={zh} mine={params.get("mine") === "1"} />
            ) : article ? (
              <main>
                <nav className="nye-index" aria-label={zh ? "邀请函目录" : "Invitation"}>
                  <a href={home}>
                    <ArrowLeft />
                    {zh ? "回现场" : "Event"}
                  </a>
                  <a href={home + "#comics"}>
                    <BookOpen />
                    {zh ? "漫画" : "Comics"}
                  </a>
                  <a href="#schedule">
                    <CalendarBlank />
                    {zh ? "日程" : "Plan"}
                  </a>
                  <a href="#join">
                    <QrCode />
                    {zh ? (closed ? "须知" : "报名") : "Info"}
                  </a>
                </nav>
                <Invitation closed={closed} />
              </main>
            ) : (
              <Hall zh={zh} initialNow={initialNow} closed={closed} />
            )}
          </>
        )}
      </div>
    </RadioProvider>
  );
}
