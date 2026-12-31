import { useState, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  Broadcast,
  Check,
  Copy,
  Heart,
  ShareNetwork,
  Sparkle,
} from "@phosphor-icons/react/ssr";
import { QRCodeSVG } from "qrcode.react";
import type { LiveBoard } from "./board";
import { NightSky } from "./Festival";
import { Modal } from "./Participation";
import { eventPath } from "./season";
import { bells, night, eventClock, schedule } from "./live-model";

const supportZero = () => 0;
type Props = { zh: boolean; live: LiveBoard };
export function Support({ zh, live, compact = false }: Props & { compact?: boolean }) {
  const hearts = live.room.hearts;
  const count = useSyncExternalStore(hearts.subscribe, hearts.value, supportZero);
  const label = zh ? "点赞支持" : "Send love";
  const [pulses, pulse] = useState(0);
  return (
    <button
      type="button"
      className="ny-support"
      data-small={compact}
      aria-label={label + " · " + count}
      title={label}
      onClick={() => {
        hearts.tap();
        pulse((v) => v + 1);
      }}
    >
      <span className="ny-beat">
        <Heart weight="fill" />
        {pulses > 0 && (
          <span key={pulses} aria-hidden className="ny-heart-flight">
            <Heart weight="fill" />
            <Heart weight="fill" />
            <Heart weight="fill" />
          </span>
        )}
      </span>
      {!compact && <span>{label}</span>}
      <b>{count.toLocaleString("en-US")}</b>
    </button>
  );
}

const publicLink = (zh: boolean) => "https://cmi.community" + eventPath + (zh ? "" : "?lang=en");
export function Share({ zh, icon = false }: { zh: boolean; icon?: boolean }) {
  const [open, show] = useState(false),
    [copied, copy] = useState(false),
    [manual, write] = useState(false);
  const label = zh ? "分享庆典" : "Share event";
  const url = publicLink(zh),
    title = zh ? "CMI 社区跨年庆典 · 2026 → 2027" : "CMI New Year’s Celebration · 2026 → 2027";
  async function duplicate() {
    try {
      await navigator.clipboard.writeText(url);
      copy(true);
    } catch {
      write(true);
    }
  }
  async function forward() {
    try {
      await navigator.share({ title, url });
    } catch (error) {
      if ((error as Error).name !== "AbortError") await duplicate();
    }
  }
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        className={icon ? "ny-icon ny-share" : "ny-share"}
        onClick={() => {
          copy(false);
          write(false);
          show(true);
        }}
      >
        <ShareNetwork weight="bold" />
        {!icon && label}
      </button>
      {open && (
        <Modal title={label} style="ny-share-sheet" close={() => show(false)}>
          <section>
            <QRCodeSVG
              value={url}
              size={240}
              marginSize={4}
              level="M"
              title={zh ? "扫码参加庆典" : "Scan to join"}
            />
            <strong>{title}</strong>
            <p>{zh ? "发给今年想一起跨年的朋友。" : "Invite a friend to celebrate with you."}</p>
            <button type="button" className="ny-action" onClick={duplicate}>
              {copied ? <Check /> : <Copy />}
              {copied ? (zh ? "已复制" : "Copied") : zh ? "复制活动链接" : "Copy event link"}
            </button>
            {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
              <button className="ny-link" type="button" onClick={forward}>
                <ShareNetwork />
                {zh ? "发送给朋友" : "Send to a friend"}
              </button>
            )}
            {manual && (
              <input
                readOnly
                value={url}
                aria-label={zh ? "长按复制链接" : "Select to copy"}
                onFocus={(e) => e.currentTarget.select()}
              />
            )}
          </section>
        </Modal>
      )}
    </>
  );
}

const zones = ["清迈时间", "北京时间"];
const englishZones = ["Chiang Mai", "Beijing"];
export function ZoneSwitch({
  zh,
  beijing,
  choose,
}: {
  zh: boolean;
  beijing: boolean;
  choose: (v: boolean) => void;
}) {
  return (
    <div className="ny-zones" role="group" aria-label={zh ? "日程时区" : "Programme time zone"}>
      {(zh ? zones : englishZones).map((label, i) => (
        <button key={label} type="button" aria-pressed={beijing === !!i} onClick={() => choose(!!i)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function WelcomeNotes({ zh, now, beijing }: { zh: boolean; now: number; beijing: boolean }) {
  const at = (i: number) => eventClock(schedule[i].at, beijing);
  const today = now >= night && now < bells;
  return (
    <div className="ny-highlights">
      <a href="#photos">
        <Sparkle weight="duotone" aria-hidden />
        <div>
          <small>
            {zh
              ? now >= bells
                ? "共同回顾"
                : today
                  ? "全天持续更新"
                  : "12 月 31 日 · 全天更新"
              : now >= bells
                ? "OUR YEAR"
                : "UPDATES ALL DAY"}
          </small>
          <h2>{zh ? "赛博跨年，共同在场" : "Celebrate from anywhere"}</h2>
          <p>
            {zh
              ? "从早市的第一袋食材到午夜的烟花，照片、留言和祝福都会在这里汇合。"
              : "See the day unfold in photos, messages and wishes, from the morning market to midnight."}
          </p>
        </div>
        <ArrowUpRight aria-hidden />
      </a>
      <a href="#fire">
        <Broadcast weight="duotone" aria-hidden />
        <div>
          <small>
            {(zh ? zones : englishZones)[+beijing]} · {at(4)} {zh ? "全站开播" : "RADIO"}
          </small>
          <h2>{zh ? "围炉夜话与篝火故事会" : "Stories around the fire"}</h2>
          <p>
            {zh
              ? at(5) + " 围炉夜话。打开社区电台，听清迈现场的故事，也把你的声音送到火边。"
              : "At " +
                at(5) +
                ", listen to stories live from Chiang Mai and add your own voice to the circle."}
          </p>
        </div>
        <ArrowUpRight aria-hidden />
      </a>
    </div>
  );
}

export function WelcomeScreen({ zh, live, now }: { now: number } & Props) {
  const past = now >= bells;
  return (
    <section className="ny-welcome">
      <NightSky />
      <div className="ny-welcome-intro">
        <div className="nye-kicker">
          <time dateTime="2026-12-31">2026.12.31</time>✦ {zh ? "清迈现场 · 线上同步" : "Chiang Mai · Online"}
        </div>
        <h1>
          {zh ? (
            <>
              <em>CMI</em> 社区跨年庆典
            </>
          ) : (
            "CMI New Year’s Celebration"
          )}
        </h1>
        <p>
          {zh
            ? past
              ? "2027，元旦快乐"
              : "2026，感谢有你"
            : past
              ? "Happy New Year, 2027"
              : "Thank you for sharing 2026 with us"}
        </p>
        <div>
          {zh
            ? past
              ? "感谢你与我们一起跨年。"
              : "在清迈，也在远方。我们一起迎接 2027 年元旦。"
            : past
              ? "Thank you for being here."
              : "From Chiang Mai to wherever you are, welcome 2027 with us."}
        </div>
      </div>
      <footer>
        <div className="ny-pass">
          <QRCodeSVG
            value={publicLink(zh)}
            size={180}
            marginSize={4}
            level="M"
            title={zh ? "扫码参加庆典" : "Scan to join"}
          />
          <span>{zh ? "扫码参加庆典" : "Scan to join"}</span>
        </div>
        <div className="ny-signal">
          <b>
            {zh
              ? past
                ? "一起回顾这一天"
                : "赛博跨年 · 全天持续更新"
              : past
                ? "Our day together"
                : "Join online · Updates all day"}
          </b>
          <p>
            {zh
              ? "你留下的照片和故事，将成为 CMI 的 2026 年度回顾。"
              : "Your photos and stories will be part of CMI’s 2026 year in review."}
          </p>
          <small>
            {zh
              ? "清迈时间　19:00 全站广播　·　19:30 围炉夜话与篝火故事会"
              : "Chiang Mai time　19:00 Radio　·　19:30 Fireside stories"}
          </small>
        </div>
        <Support live={live} zh={zh} />
      </footer>
    </section>
  );
}
