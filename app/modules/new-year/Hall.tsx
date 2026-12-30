import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Campfire,
  Camera,
  Check,
  CookingPot,
  EnvelopeSimpleOpen,
  FilmSlate,
  Heart,
  StarFour,
  TelevisionSimple,
  X,
} from "@phosphor-icons/react/ssr";
import { RadioTimeline } from "./RadioTimeline";
import { Online } from "./Online";
import "./online.css";
import { CollectionDesk, Invitations } from "./CollectionPage";
import { Bookshelf } from "./Comics";
import { eventPath } from "./season";
import { useBoard } from "./board";
import { Basket, Compose, Controls, Letter, Wall, Wishes } from "./Participation";
import { Agenda, Camp, Cinema, screenUrl, ToScreen } from "./Show";
import { useTime } from "./Stage";
import { bells, labels, pictureUrl, voiceUrl, remaining, screens } from "./live-model";

export function HostDesk({ zh }: { zh: boolean }) {
  const live = useBoard(true, false);
  const [all, history] = useState(false);
  const [desk, show] = useState<"day" | "memory" | "logo">("day");
  const rows = live.board?.entries.filter((item) => all || !item.visible) || [];
  return (
    <main className="ny-host ny-width">
      <h1>{zh ? "跨年现场管理" : "Host desk"}</h1>
      <p>在已登录的设备上打开下方任一大屏，扫码者可直接上墙。请勿转发现场码。普通访客的投稿在这里审核。</p>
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
      <p>放映、倒数时不显示二维码。请从相册或日程大屏扫码。</p>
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
          <div className="ny-tools">
            <button
              className="ny-action"
              disabled={!live.board}
              aria-pressed={!all}
              onClick={() => history(false)}
            >
              待审核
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
          {live.board && !rows.length && <p>没有{all ? "投稿" : "待审核内容"}。</p>}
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
                    　{row.visible ? "已公开" : "待审核"}　{row.author}
                  </small>
                  {row.body} {row.detail}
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

export function Hall({
  zh,
  closed,
  initialNow,
  radio,
}: {
  zh: boolean;
  closed: boolean;
  initialNow: number;
  radio: boolean;
}) {
  const live = useBoard(false, false);
  const now = useTime(initialNow);
  const article = eventPath + "?page=letter" + (zh ? "" : "&lang=en");
  const [letter, write] = useState(false);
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
    ["fire", Campfire, zh ? "听夜聊" : "Fireside"],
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
              <StarFour weight="fill" />
              CMI STUDIO<span>2026.12.31</span>
            </div>
            <h1>
              {zh ? (
                <>
                  跨年<span>一日幼稚园</span>
                </>
              ) : (
                <>
                  New Year’s Eve<span>Recess for grown-ups</span>
                </>
              )}
            </h1>
            <p className="nye-lead">
              {zh ? "装了一年大人，今晚终于可以露馅了。" : "We’ve acted like grown-ups all year. Let’s play!"}
            </p>
            <div className="nye-entry">
              <a href={screenUrl(zh, "schedule")}>
                <TelevisionSimple />
                {zh ? "打开大屏" : "TV mode"}
              </a>
              <a href={article}>
                {zh ? "读邀请函" : "Invitation"}
                <ArrowRight />
              </a>
            </div>
            <div className="ny-address">
              {zh ? "清迈时间 10:00 至次日零点" : "10 am to midnight in Chiang Mai"}　·　
              <a href={article + "#join"}>
                {closed
                  ? zh
                    ? "入园须知 · 已结束"
                    : "Event ended"
                  : zh
                    ? "入园须知与报名"
                    : "Details & sign-up"}{" "}
                <ArrowUpRight />
              </a>
            </div>
          </div>
          <Bookshelf zh={zh} />
        </div>
      </div>
      <Online
        zh={zh}
        live={live}
        dock={
          <nav className="ny-dock" aria-label={zh ? "参与跨年" : "Join in"}>
            <div className="ny-width">
              {quick.map(([key, Icon, label]) =>
                key === "letter" ? (
                  <button key={key} onClick={() => write(true)}>
                    <Icon weight="duotone" />
                    {label}
                  </button>
                ) : (
                  <a key={key} href={"#" + key}>
                    <Icon weight="duotone" />
                    {label}
                  </a>
                ),
              )}
            </div>
          </nav>
        }
      />
      {letter && <Letter zh={zh} close={() => write(false)} />}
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
        <Agenda now={now} zh={zh} />
      </section>
      <Invitations zh={zh} />
      <section id="fire" className="ny-campsite">
        <Camp zh={zh} radio={radio} live={live} />
      </section>
      <section id="photos" className="ny-width ny-section ny-photos">
        <div className="ny-tools ny-bar">
          <div>
            <div className="ny-eyebrow">01　 /　 CMI PHOTO CLUB</div>
            <h2>{zh ? "我们拍的这一天" : "The day we share"}</h2>
          </div>
          <div className="ny-tools">
            <ToScreen zh={zh} scene="photos" />
            <Compose kind="photo" live={live} zh={zh} />
          </div>
        </div>
        <p className="ny-muted">
          {live.sync === "ok" && <Check weight="bold" />}
          {live.board?.direct
            ? zh
              ? "你已在现场。发布后，大家就能在屏幕上看到。"
              : "You’re here. Posts appear live."
            : zh
              ? "现场扫码直接上墙，其他投稿审核后展示。"
              : "Scan at the event to post live. Other submissions are reviewed."}
        </p>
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
            <img src="/new-year/2026/article/04.webp" alt="" loading="lazy" />
          </div>
          <Basket zh={zh} live={live} />
        </div>
      </section>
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
              ? "放一盏灯，和大家分享祝福。也可以写封只留给自己的信。"
              : "Share a lantern with everyone, or keep a letter just for yourself."}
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
          {zh ? "第二页 · 跨年邀请函全文" : "Page 2 · Full invitation"} <ArrowRight />
        </a>
      </footer>
    </main>
  );
}
