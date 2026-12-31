import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Campfire,
  Camera,
  CookingPot,
  EnvelopeSimpleOpen,
  FilmSlate,
  Heart,
  StarFour,
  TelevisionSimple,
  X,
} from "@phosphor-icons/react/ssr";
import { Share, Support, WelcomeNotes } from "./Celebration";
import { RadioTimeline } from "./RadioTimeline";
import { Captured } from "./PhotoDate";
import { Online } from "./Online";
import "./online.css";
import { CollectionDesk, Invitations } from "./CollectionPage";
import { Bookshelf } from "./Comics";
import { eventPath } from "./season";
import { useBoard } from "./board";
import { PostOffice } from "./PostOffice";
import { Basket, Compose, Controls, Wall, Wishes } from "./Participation";
import { PixelCamp } from "./PixelCamp";
import { FireRadio } from "./FireRadio";
import { Agenda, Cinema, screenUrl, ToScreen } from "./Show";
import { PartyBrand, useTime } from "./Stage";
import { FireLog } from "./FireLog";
import { bells, eventClock, schedule, labels, pictureUrl, voiceUrl, remaining, screens } from "./live-model";

export function HostDesk({ zh }: { zh: boolean }) {
  const live = useBoard(true, false);
  const [all, history] = useState(true);
  const [desk, show] = useState<"day" | "memory" | "logo">("day");
  const rows = live.board?.entries.filter((item) => all || !item.visible) || [];
  return (
    <main className="ny-host ny-width">
      <h1>{zh ? "跨年现场管理" : "Host desk"}</h1>
      <p>所有公开投稿直接上墙。可在这里撤下内容，或在相册和创作墙中暂停征集。</p>
      <a className="ny-link" href="/admin/events">
        ← 返回活动管理
      </a>
      <div className="ny-tools">
        {screens.map((s) => (
          <a key={s} className="ny-link" href={screenUrl(zh, s, true)} target="_blank" rel="noopener">
            {labels[s][zh ? 0 : 1]} <ArrowUpRight />
          </a>
        ))}
      </div>
      <RadioTimeline live={live} />
      <p>现场码还可用来帮大家勾选已买到的食材。</p>
      <div className="ny-tools ny-tabs">
        {(["day", "memory", "logo"] as const).map((tab, i) => (
          <button
            key={tab}
            disabled={!live.board}
            className="ny-link"
            aria-pressed={desk === tab}
            onClick={() => show(tab)}
          >
            {["现场投稿", "幸福瞬间", "Logo 创作"][i]}
          </button>
        ))}
      </div>
      {desk !== "day" ? (
        <CollectionDesk kind={desk} />
      ) : (
        <>
          <details>
            <summary>篝火公屏 · 全部动态</summary>
            <FireLog zh={zh} live={live} />
          </details>
          <div className="ny-tools">
            <button
              className="ny-action"
              disabled={!live.board}
              aria-pressed={!all}
              onClick={() => history(false)}
            >
              未公开
            </button>
            <button
              className="ny-link"
              disabled={!live.board}
              aria-pressed={all}
              onClick={() => history(true)}
            >
              全部投稿
            </button>
          </div>
          {live.sync === "error" && <p>连接失败，请重新登录管理员账号。</p>}
          {live.notice && <p>{live.notice}</p>}
          {live.board && !rows.length && <p>没有{all ? "投稿" : "未公开内容"}。</p>}
          <div className="ny-album">
            {rows.map((row) => (
              <figure key={row.id}>
                {row.kind === "photo" && (
                  <a href={pictureUrl(row.id, true)} target="_blank" rel="noreferrer">
                    <img src={pictureUrl(row.id, true)} alt={row.body} loading="lazy" />
                  </a>
                )}
                {row.kind === "voice" && <audio src={voiceUrl(row.id, true)} controls preload="none" />}
                <figcaption>
                  <small>
                    {row.kind === "photo"
                      ? "照片"
                      : row.kind === "grocery"
                        ? "采购"
                        : row.kind === "keyword"
                          ? "年度关键词"
                          : row.kind === "sign"
                            ? "参与署名"
                            : row.kind === "voice"
                              ? "语音"
                              : row.kind === "chat"
                                ? "弹幕"
                                : "祝福"}
                    　{row.visible ? "已公开" : "未公开"}　{row.author}
                  </small>
                  {row.body} {row.detail}
                  <Captured zh={zh} value={row.taken_at} />
                  {row.kind === "grocery" && (
                    <span>
                      {" "}
                      {row.bought ? "已买" : "待买"} {row.price === null ? "" : "฿" + row.price / 100}
                    </span>
                  )}
                </figcaption>
                <Controls {...{ live, zh, row }} />
              </figure>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

export function Hall({ zh, closed, initialNow }: { zh: boolean; closed: boolean; initialNow: number }) {
  const live = useBoard(false, false);
  const now = useTime(initialNow);
  const [beijing, choose] = useState(false);
  const article = eventPath + "?page=letter" + (zh ? "" : "&lang=en");
  useEffect(() => {
    if (location.hash === "#comics") {
      const frame = requestAnimationFrame(() =>
        document.getElementById("comics")?.scrollIntoView({ block: "start", behavior: "instant" }),
      );
      return () => cancelAnimationFrame(frame);
    }
    if (/^#(invitation|poster|join|market|kitchen|games|dinner|midnight)$/.test(location.hash)) {
      location.replace(article + location.hash);
    }
  }, [article]);
  const quick = [
    ["photos", Camera, zh ? "传照片" : "Photos"],
    ["basket", CookingPot, zh ? "记食材" : "Groceries"],
    ["fire", Campfire, zh ? "围篝火" : "Fireside"],
    ["letter", EnvelopeSimpleOpen, zh ? "写封信" : "Letter"],
    ["wishes", Heart, zh ? "送祝福" : "Wishes"],
    ["cinema", FilmSlate, zh ? "看回顾" : "Films"],
  ] as const;
  return (
    <main className="ny-hall">
      <div className="nye-desk">
        <div className="nye-jacket">
          <div className="nye-editorial">
            <div className="nye-kicker">
              <time dateTime="2026-12-31">2026.12.31</time>
              <StarFour weight="fill" aria-hidden />
              <span>{zh ? "清迈现场 · 线上同步" : "Chiang Mai · Online"}</span>
            </div>
            <h1>
              {zh ? (
                <>
                  <em>CMI</em> 社区跨年庆典
                </>
              ) : (
                <>
                  CMI New Year’s
                  <br />
                  Celebration
                </>
              )}
            </h1>
            <p className="nye-salute">
              {zh
                ? now < bells
                  ? "2026，感谢有你"
                  : "2027，元旦快乐"
                : now < bells
                  ? "Thank you for sharing 2026 with us"
                  : "Happy New Year, 2027"}
              <StarFour weight="fill" aria-hidden />
            </p>
            <p className="nye-lead">
              {now < bells ? (
                zh ? (
                  <>
                    这一年，辛苦了。无论你在清迈还是远方，
                    <br />
                    今晚，我们一起迎接 2027 年元旦。
                  </>
                ) : (
                  "Join us in Chiang Mai or from afar as we welcome 2027 together."
                )
              ) : zh ? (
                "感谢你与我们一起跨年。愿新的一年，我们还有许多相聚的日子。"
              ) : (
                "Thank you for seeing in the new year with us. Here’s to more time together."
              )}
            </p>
            <p className="ny-dedication">
              {zh ? (
                <>
                  如果你曾在清迈客栈度过一段好时光，或是在某个瞬间喜欢上了 CMI，想请你回来坐坐。
                  <strong>你在这里留下的照片、声音和故事，都会成为我们 2026 年回顾的一部分。</strong>
                </>
              ) : (
                "If CMI has meant something to you, come sit with us again. The photos, voices and stories you share here will be part of our 2026 year in review."
              )}
            </p>
            {now < bells && (
              <a className="ny-brief" href="#fire">
                {zh ? "全天更新 · " : "All day · "}
                {zh ? (beijing ? "北京时间" : "清迈时间") : beijing ? "Beijing" : "Chiang Mai"}{" "}
                {eventClock(schedule[4].at, beijing)} {zh ? "全站开播" : "radio"}
                <ArrowRight aria-hidden />
              </a>
            )}
            <div className="nye-entry">
              <a href={screenUrl(zh, "welcome")}>
                <TelevisionSimple />
                {zh ? "打开大屏" : "TV mode"}
              </a>
              <a href={article}>
                {zh ? "读邀请函" : "Invitation"}
                <ArrowRight />
              </a>
              <Support live={live} zh={zh} />
              <Share zh={zh} />
            </div>
            <div className="ny-address">
              {zh ? "清迈时间 10:00 至午夜" : "10 am to midnight in Chiang Mai"}
              {" · "}
              <a href={article + "#join"}>
                {closed
                  ? zh
                    ? "现场活动已结束"
                    : "Event ended"
                  : zh
                    ? "现场报名与须知"
                    : "Details & sign-up"}{" "}
                <ArrowUpRight />
              </a>
            </div>
          </div>
          <Bookshelf zh={zh} />
        </div>
        <WelcomeNotes zh={zh} now={now} beijing={beijing} />
      </div>
      <Online
        zh={zh}
        live={live}
        dock={
          <nav className="ny-dock" aria-label={zh ? "参与跨年" : "Join in"}>
            <div className="ny-width">
              {quick.map(([key, Icon, label]) => (
                <a key={key} href={"#" + key}>
                  <Icon weight="duotone" />
                  {label}
                </a>
              ))}
            </div>
          </nav>
        }
      />
      {live.notice && (
        <div className="ny-message" role="status">
          {live.notice}
          <button className="ny-icon" aria-label="Close" onClick={() => live.setNotice("")}>
            <X />
          </button>
        </div>
      )}
      {live.sync === "error" && (
        <div className="ny-message" role="status">
          {zh ? "现场墙连接中断，正在重试。" : "Reconnecting to the live wall."}
        </div>
      )}
      <section id="schedule" className="ny-width ny-section">
        <Agenda now={now} zh={zh} beijing={beijing} choose={choose} />
      </section>
      <Invitations zh={zh} live={live} />
      <section id="fire" className="ny-campsite">
        <PixelCamp
          zh={zh}
          live={live}
          inline
          wrap={(room) => (
            <div className="ny-stage px-inline" data-scene="fire">
              <header className="ny-stage-head">
                <PartyBrand zh={zh} now={now} scene="fire" />
                <div className="ny-tools">
                  <FireRadio zh={zh} />
                  <ToScreen zh={zh} scene="fire" />
                </div>
              </header>
              <div className="ny-stage-center">{room}</div>
            </div>
          )}
        />
      </section>
      <section id="photos" className="ny-width ny-section ny-photos">
        <div className="ny-tools ny-bar">
          <div>
            <div className="ny-eyebrow">01　 /　 CMI PHOTO CLUB</div>
            <h2>{zh ? "我们拍的这一天" : "The day we share"}</h2>
          </div>
          <div className="ny-tools">
            <ToScreen zh={zh} scene="photos" />
          </div>
        </div>
        <Wall live={live} zh={zh} />
      </section>
      <section id="basket" className="ny-kitchen">
        <div className="ny-width ny-section">
          <div>
            <div className="ny-eyebrow">02　 /　 CMI KITCHEN</div>
            <h2>{zh ? "今晚吃点什么？" : "What’s cooking?"}</h2>
            <p>
              {zh
                ? "逛超市时顺手记一笔。勾掉已买的，下一位就知道还缺什么。"
                : "Record what’s in the cart. Tick off purchases as you go."}
            </p>
            <div className="ny-tools">
              <Compose kind="grocery" zh={zh} live={live} />
              <ToScreen zh={zh} scene="basket" />
            </div>
          </div>
          <Basket zh={zh} live={live} />
        </div>
      </section>
      <PostOffice zh={zh} live={live} />
      <section id="wishes" className="ny-night">
        <div className="ny-width ny-section">
          <div className="ny-tools ny-bar">
            <div>
              <div className="ny-eyebrow">03　 /　 DEAR 2027</div>
              <h2>{zh ? "新的一年，愿……" : "A wish for 2027"}</h2>
            </div>
            <ToScreen zh={zh} scene="wishes" />
          </div>
          <p>
            {zh
              ? "把新年的愿望写在灯上，让火边的朋友也看见。"
              : "Light a lantern and share your wish with friends around the fire."}
          </p>
          <Wishes live={live} zh={zh} />
        </div>
      </section>
      <section id="cinema" className="ny-width ny-section">
        <div className="ny-eyebrow">04　 /　 YEAR IN REVIEW</div>
        <Cinema zh={zh} />
      </section>
      <section id="clock" className="ny-night">
        <div className="ny-width ny-counter">
          <span>
            {now < bells
              ? zh
                ? "距离清迈的 2027"
                : "Midnight in Chiang Mai"
              : zh
                ? "新年快乐"
                : "Happy New Year"}
          </span>
          <b>{now < bells ? remaining(now) : "2027"}</b>
          <ToScreen scene="clock" zh={zh} />
        </div>
      </section>
      <footer className="ny-width ny-tools ny-bar">
        <a className="ny-link" href="#comics">
          {zh ? "回到漫画" : "Back to books"}
        </a>
        <a className="ny-link" href={article}>
          {zh ? "第二页 · 跨年邀请函" : "Page 2 · Invitation"} <ArrowRight />
        </a>
      </footer>
    </main>
  );
}
