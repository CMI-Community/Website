import { useState, useCallback, type MouseEvent } from "react";
import {
  ArrowRight,
  Broadcast,
  CaretRight,
  Play,
  Shuffle,
  StarFour,
  X,
  TelevisionSimple,
} from "@phosphor-icons/react/ssr";
import { call, type LiveBoard } from "./board";
import { Conversation, Sparks } from "./Messages";
import { KeywordWall } from "./KeywordWall";
import { allWords } from "./words";
import { Modal } from "./Participation";
import { FireLog, FuelBar, Modes, useHeat } from "./FireLog";
import { FilmPlayer } from "./Screening";
import { FireRadio } from "./FireRadio";
import { Toy } from "./Toys";
import { Roast } from "./Roast";
import { Bonfire } from "./Bonfire";
import { eventPath } from "./season";
import { films, rounds, topics, followUps, schedule, moment, localClock, type Scene } from "./live-model";

export function screenUrl(zh: boolean, scene: Scene, host = false) {
  return eventPath + "?screen=" + scene + (zh ? "" : "&lang=en") + (host ? "&host=1" : "");
}
export function ToScreen({ zh, scene }: { zh: boolean; scene: Scene }) {
  return (
    <a className="ny-link ny-big" href={screenUrl(zh, scene)}>
      <TelevisionSimple />
      {zh ? "大屏" : "TV"}
    </a>
  );
}

export function Agenda({
  zh,
  now,
  tv = false,
  select,
}: {
  zh: boolean;
  now: number;
  tv?: boolean;
  select?: (s: Scene) => void;
}) {
  const active = moment(now);
  return (
    <div className="ny-times">
      <div className="ny-tools ny-bar">
        <h2>
          {tv
            ? zh
              ? "CMI 社区跨年庆典"
              : "CMI New Year’s Celebration"
            : zh
              ? "庆典日程"
              : "Celebration schedule"}
        </h2>
        <div className="ny-tools">
          <span className="ny-local">
            <i />
            {zh ? "清迈" : "Chiang Mai"}　{localClock(now)}
          </span>
          {!tv && <ToScreen zh={zh} scene="schedule" />}
        </div>
      </div>
      <ol>
        {schedule.map((slot, i) => {
          const current = i === active;
          return (
            <li key={slot.id} data-current={current} data-past={i < active}>
              <a
                href={"#" + slot.target}
                onClick={
                  select
                    ? (e) => {
                        e.preventDefault();
                        select(slot.target as Scene);
                      }
                    : undefined
                }
                aria-current={current ? "time" : undefined}
              >
                <div className="ny-hour">
                  {slot.time}
                  <small>
                    {current ? (zh ? "此刻" : "Now") : i === active + 1 ? (zh ? "下一场" : "Next") : null}
                  </small>
                </div>
                <div className="ny-track">
                  <i />
                </div>
                <span>
                  {zh && tv
                    ? slot.summary.split("，").map((s, k) => (
                        <span key={k} className="ny-line">
                          {s}
                        </span>
                      ))
                    : zh
                      ? slot.summary
                      : slot.en}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Camp({
  zh,
  radio,
  live,
  tv = false,
  host = false,
}: {
  zh: boolean;
  radio: boolean;
  live: LiveBoard;
  tv?: boolean;
  host?: boolean;
}) {
  const [chat, talk] = useState(false),
    [sending, setSending] = useState(false),
    [problem, warn] = useState(false);
  const [topic, change] = useState(0);
  const [list, log] = useState(false);
  const fire = live.board?.fire;
  const { ms, heat, sticks } = useHeat(fire);
  function listing(next: boolean) {
    log(next);
    watch(undefined);
    expand(false);
    focus(undefined);
  }
  const [wordId, choose] = useState(""),
    [showWords, more] = useState(false);
  const word = allWords(live.board?.entries).find((w) => w.id === wordId);
  const [film, watch] = useState<number>();
  const [open, expand] = useState(false);
  const [branch, focus] = useState<number>();
  const pick = films.findIndex((f) => f.prompt === topic);
  const language = zh ? 0 : 1;
  const options = word?.prompts ?? followUps[topic];
  const room = (word ? "word-" + word.id : "fire-" + topic) + (branch === undefined ? "" : "-" + branch);
  const onAir = live.board?.topic;
  async function publish(value = room) {
    setSending(true);
    warn(false);
    try {
      await call("/air", true, { topic: value });
    } catch {
      warn(true);
    } finally {
      setSending(false);
    }
  }
  function follow() {
    if (!onAir) return;
    const [type, i, j] = onAir.split("-");
    move(type === "word" ? 0 : +i);
    if (type === "word") choose(i);
    if (j !== undefined) {
      expand(true);
      focus(+j);
    }
  }
  function pickWord(id: string) {
    move(0);
    choose(id);
    more(false);
    expand(true);
    if (host && live.board?.open) void publish("word-" + id);
    if (!tv) document.getElementById("fire")?.scrollIntoView({ block: "start" });
  }
  function move(i: number) {
    log(false);
    choose("");
    change(i);
    watch(undefined);
    focus(undefined);
    expand(false);
  }
  function toggle(event: MouseEvent<HTMLButtonElement>) {
    log(false);
    if (branch !== undefined) {
      focus(undefined);
      return;
    }
    if (!open && window.matchMedia("(max-width: 740px)").matches) {
      event.currentTarget.closest(".ny-hearth")?.scrollIntoView({ block: "start" });
    }
    expand(!open);
  }
  const hint =
    branch !== undefined
      ? zh
        ? "回到这一问"
        : "Main prompt"
      : open
        ? zh
          ? "收起"
          : "Close questions"
        : zh
          ? "展开聊聊"
          : "Tell me more";
  return (
    <>
      <div className="ny-camp" data-log={list} data-expanded={open} data-topic={room}>
        {showWords && (
          <Modal style="ny-word-modal" title={zh ? "CMI 2026 关键词" : "CMI 2026"} close={() => more(false)}>
            <KeywordWall live={live} zh={zh} tv={host} pick={pickWord} />
          </Modal>
        )}
        {chat && <Conversation room={room} live={live} zh={zh} close={() => talk(false)} readOnly={host} />}
        <div className="ny-camp-body">
          <div className="ny-camp-sign">
            <div className="ny-eyebrow">
              <Broadcast weight="bold" />
              {zh ? "CMI · 赛博篝火夜聊" : "CMI · Cyber campfire"}
            </div>
            <div
              className="ny-phases"
              role="img"
              aria-label={zh ? "过去、当下和未来" : "Past, present and future"}
            >
              {(zh ? ["过去", "当下", "未来"] : ["Past", "Present", "Future"]).map((name, i) => (
                <i key={name} title={name} data-lit={i === (topic < 3 ? 0 : topic === 3 ? 1 : 2)} />
              ))}
            </div>
            {!tv && <ToScreen zh={zh} scene="fire" />}
          </div>
          <h3>
            {zh ? "聊聊你的 " : "Tell us about your "}
            <em>2026</em>
            {zh ? " 和 " : " and "}
            <em>2027</em>
          </h3>
          <FireRadio zh={zh} radio={radio} />
          <div className="ny-question">
            <div className="ny-orbit-tools">
              <div className="ny-tools ny-prompt-tools">
                <button
                  className="ny-link"
                  onClick={() => (word ? move(0) : move((topic + 1) % topics.length))}
                >
                  <Shuffle />
                  {zh ? "换个话题" : "Next prompt"}
                </button>
                <button
                  className="ny-link"
                  onClick={() => {
                    expand(false);
                    focus(undefined);
                    log(false);
                    watch(film === undefined ? (pick < 0 ? 1 : pick) : undefined);
                  }}
                >
                  {film === undefined ? <Play weight="fill" /> : <X />}
                  {film === undefined
                    ? zh
                      ? "放段视频"
                      : "Watch a clip"
                    : zh
                      ? "回到话题"
                      : "Back to topic"}
                </button>
              </div>
              <Modes list={list} zh={zh} set={listing} />
            </div>
            <div className="ny-hearth">
              <div className="ny-flame-zone">
                <Bonfire heat={heat} sticks={sticks} />
              </div>
              {film === undefined && !list && <Sparks zh={zh} live={live} />}
              {film === undefined && fire && <FuelBar fire={fire} ms={ms} zh={zh} add={() => talk(true)} />}
              {film === undefined && (
                <div className="ny-voice">
                  <blockquote aria-live="polite" aria-atomic="true">
                    <button type="button" className="ny-prompt" onClick={toggle} aria-expanded={open}>
                      <span key={room}>
                        {branch === undefined
                          ? (word?.title[language] ?? topics[topic][language])
                          : options[branch][language]}
                      </span>
                      <small>
                        <StarFour weight="fill" />
                        {hint}
                        <StarFour weight="fill" />
                      </small>
                    </button>
                  </blockquote>
                </div>
              )}
            </div>

            {list ? (
              <FireLog live={live} zh={zh} display={host} />
            ) : open ? (
              <div className="ny-reflect">
                {branch === undefined && (
                  <p className="ny-word-lead">{(word ?? rounds[topic]).lead[language]}</p>
                )}
                <div
                  className="ny-follow"
                  role="group"
                  aria-label={zh ? "选一个追问放在火堆上方" : "Choose a follow-up"}
                >
                  {options.map((pair, i) => (
                    <button
                      type="button"
                      key={i}
                      aria-pressed={branch === i}
                      onClick={() => focus(branch === i ? undefined : i)}
                    >
                      <span>0{i + 1}</span>
                      {pair[language]}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="ny-topic-nav" role="group" aria-label={zh ? "挑选话题" : "Choose a topic"}>
                <svg className="ny-orbit" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M12 35 26 79 43 24 54 78 72 71 86 39" />
                  <path d="M12 35 Q43 8 86 39" />
                </svg>
                {rounds.map(({ name, title, star }, i) => (
                  <button
                    key={i}
                    aria-label={title[language]}
                    title={title[language]}
                    aria-pressed={!word && i === topic}
                    data-main={!!star}
                    data-star={star}
                    onClick={() => move(i)}
                  >
                    <StarFour weight="fill" />
                    <span>{name[language]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {film === undefined && (
            <div className="ny-fire-actions">
              <button type="button" onClick={() => talk(true)}>
                <Toy name="mic" />
                <span>{host ? (zh ? "弹幕记录" : "History") : zh ? "发弹幕" : "Join chat"}</span>
              </button>
              {tv ? (
                <button type="button" onClick={() => more(true)}>
                  <Toy name="book" />
                  <span>{zh ? "关键词" : "Yearbook"}</span>
                </button>
              ) : (
                <a href="#words">
                  <Toy name="book" />
                  <span>{zh ? "年度关键词" : "Yearbook"}</span>
                </a>
              )}
              <Roast live={live} zh={zh} />
            </div>
          )}
          <div className="ny-publish">
            {host && live.board?.open ? (
              <button type="button" disabled={sending || room === onAir} onClick={() => void publish()}>
                {problem ? "重试" : room === onAir ? "已同步" : sending ? "…" : "同步话题给线上"}
              </button>
            ) : onAir && room !== onAir ? (
              <button type="button" onClick={follow}>
                {zh ? "跟上现场" : "Live prompt"}
              </button>
            ) : null}
          </div>
        </div>
        {film !== undefined && (
          <div className="ny-fire-movie">
            <FilmPlayer zh={zh} index={film} close={() => watch(undefined)} />
          </div>
        )}
      </div>
      {!tv && (
        <div className="ny-width ny-section" id="words">
          <KeywordWall live={live} zh={zh} pick={pickWord} />
        </div>
      )}
    </>
  );
}
export function Cinema({ zh, tv = false }: { zh: boolean; tv?: boolean }) {
  const [pick, choose] = useState(0);
  const [active, play] = useState(false);
  const [continuous, setContinuous] = useState(true);
  const next = useCallback(
    () => choose((current) => (current === pick ? Math.min(current + 1, films.length - 1) : current)),
    [pick],
  );
  const film = films[pick];
  return (
    <div className="ny-cinema">
      <div className="ny-tools ny-bar">
        <h2>{zh ? "2026，散场之前" : "Before the credits"}</h2>
        {!tv && <ToScreen zh={zh} scene="cinema" />}
      </div>
      <div className="ny-projection">
        <div>
          {active ? (
            <FilmPlayer
              index={pick}
              zh={zh}
              close={() => play(false)}
              playlist={{
                continuous,
                toggle: () => setContinuous((v) => !v),
                next: pick < films.length - 1 ? next : undefined,
              }}
            />
          ) : (
            <button className="ny-marquee" onClick={() => play(true)}>
              <span className="ny-eyebrow">
                {film.source}　 /　{film.source === "Bilibili" ? "中文" : "YouTube"}
              </span>
              <span className="ny-roll" aria-hidden>
                20<i>26</i>
              </span>
              <strong>{zh ? film.title : film.en}</strong>
              <span className="ny-play">
                <Play weight="fill" />
                {zh ? "开始放映" : "Play film"}
              </span>
            </button>
          )}
          <p className="ny-film-prompt">
            <span className="ny-unit">{zh ? "看完聊聊" : "After the film"}</span> <ArrowRight />{" "}
            {topics[film.prompt][zh ? 0 : 1]}
          </p>
        </div>
        <ol>
          {films.map((f, i) => (
            <li key={f.id}>
              <button
                aria-pressed={i === pick}
                onClick={() => {
                  choose(i);
                  play(true);
                }}
              >
                <small>0{i + 1}</small>
                <span>
                  {zh ? f.title : f.en}
                  <em>
                    {f.source}
                    {f.source === "Bilibili" ? " · 中文" : " · YouTube"}
                  </em>
                </span>
                {pick === i ? <Play weight="fill" /> : <CaretRight />}
              </button>
            </li>
          ))}
        </ol>
      </div>
      {!tv && (
        <p className="ny-muted">
          {zh
            ? "点选后加载第三方播放器。部分新闻镜头涉及战争或灾害，请按现场观众选择。"
            : "Selecting a film loads the external player. Some news footage includes war or disasters."}
        </p>
      )}
    </div>
  );
}
