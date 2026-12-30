import { useLocation, type ShouldRevalidateFunctionArgs } from "react-router";
import { ArrowDown, BookOpen, CalendarBlank, Clock, EnvelopeSimpleOpen, MapPin, QrCode, StarFour } from "@phosphor-icons/react/ssr";
import { Navigation } from "../modules/welcome/Navigation";
import { Bookshelf, ComicReader, edition } from "../modules/new-year/Comics";
import { eventPath, images, useSeason } from "../modules/new-year/season";
import { Invitation } from "../modules/new-year/Invitation";
import type { Route } from "./+types/new-year";
import "../modules/new-year/festival.css";
import "../modules/new-year/issue.css";

export function meta({ location }: Route.MetaArgs) {
  const zh = new URLSearchParams(location.search).get("lang") !== "en";
  const book = edition(location.search);
  const headline = book ? (zh ? book.title : book.en) :
    (zh ? "明年再长大，今晚先胡闹！清迈 2026 跨年一日幼稚园" : "New Year’s Eve 2026 in Chiang Mai");
  const title = headline + " · CMI Community";
  const description = zh ? "12 月 31 日，从一起买菜、包饺子，到围坐篝火迎接 2027 年。读 CMI 社区的跨年邀请函和上下两篇漫画。" :
    "From the market to the campfire on 31 December at CMI Studio. Explore the invitation and both chapters of our comic in Chinese.";
  const canonical = "https://cmi.community" + eventPath + (zh ? "" : "?lang=en");
  return [
    { title }, { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: canonical },
    { property: "og:title", content: title }, { property: "og:type", content: "article" },
    { property: "og:description", content: description }, { property: "og:url", content: canonical },
    { property: "og:image", content: "https://cmi.community" + images + (book ? "/books/" + book.number + "-cover.webp" : "/campfire.webp") },
    { name: "twitter:card", content: "summary_large_image" },
  ];
}

export const headers = () => ({ "Cache-Control": "no-store" });
export const loader = () => ({ initialNow: Date.now() });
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
  if (book) return <ComicReader book={book} zh={zh}/>;
  return <div className="nye-issue" data-festive="true" lang={zh ? "zh-CN" : "en"}>
    <Navigation lang={lang} current="newYear" />
    <main>
      <div className="nye-desk">
        <div className="nye-jacket">
          <div className="nye-editorial">
            <div className="nye-kicker"><StarFour weight="fill" aria-hidden/>CMI COMMUNITY <span>2026.12.31</span></div>
            <h1>{zh ? <>跨年<span>一日幼稚园</span></> : <>New Year’s Eve<span>Recess for grown-ups</span></>}</h1>
            <p className="nye-lead">{zh ? "装了一年大人，今晚终于可以露馅了。" : "We’ve acted like grown-ups all year. Let’s play!"}</p>
            <div className="nye-facts">
              <div><Clock weight="bold" />{zh ? "清迈时间 10:00 至次日零点" : "10 am to midnight, Chiang Mai time"}</div>
              <div><MapPin weight="bold" />{zh ? "清迈 · CMI Studio" : "CMI Studio, Chiang Mai"}</div>
              <div>{zh ? "场地费 100 泰铢 / 人，食材和拼车费用另摊" : "฿100 per person. Food and rides are shared separately."}</div>
            </div>
            <div className="nye-entry">
              <a href="#invitation">{zh ? "读跨年邀请函" : "Read in Chinese"}<ArrowDown weight="bold"/></a>
              <a href="#join">{closed ? (zh ? "活动已结束" : "Event ended") : (zh ? "进群报名" : "Join via WeChat")}<QrCode weight="bold" /></a>
            </div>
            {!zh && <small>Original invitation and comics in Chinese.</small>}
          </div>
          <Bookshelf zh={zh}/>
        </div>
      </div>
      <nav className="nye-index" aria-label={zh ? "跨年专页目录" : "On this page"}>
        <a href="#comics"><BookOpen/>{zh ? "漫画" : "Comics"}</a>
        <a href="#invitation"><EnvelopeSimpleOpen/>{zh ? "邀请函" : "Story"}</a>
        <a href="#schedule"><CalendarBlank/>{zh ? "日程" : "Schedule"}</a>
        <a href="#join"><QrCode/>{zh ? (closed ? "须知" : "报名") : (closed ? "Details" : "Join")}</a>
      </nav>
      <Invitation closed={closed}/>
    </main>
  </div>;
}
