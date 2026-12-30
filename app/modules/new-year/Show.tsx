import { useState } from "react";
import {
  ArrowRight,
  ArrowSquareOut,
  Broadcast,
  CaretRight,
  Play,
  Shuffle,
  X,
  TelevisionSimple,
} from "@phosphor-icons/react/ssr";
import { RadioEntry } from "../welcome/RadioEntry";
import { Bonfire } from "./Bonfire";
import { eventPath } from "./season";
import { films, topics, videoUrl, schedule, moment, localClock, type Scene } from "./live-model";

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
        <h2>{zh ? "今天怎么过" : "Our day together"}</h2>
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

export function FilmPlayer({ zh, index, close }: { zh: boolean; index: number; close: () => void }) {
  const film = films[index];
  return (
    <div className="ny-film-player">
      <iframe
        key={film.id}
        title={zh ? film.title : film.en}
        referrerPolicy="strict-origin-when-cross-origin"
        src={videoUrl(film.id, true)}
        allow="fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
      />
      <div className="ny-tools">
        <a className="ny-link" href={videoUrl(film.id, false)} target="_blank" rel="noreferrer">
          {zh ? "打不开？去原站" : "Watch on source site"}
          <ArrowSquareOut />
        </a>
        <button className="ny-link" onClick={close}>
          <X />
          {zh ? "收起视频" : "Close video"}
        </button>
      </div>
    </div>
  );
}
export function Camp({ zh, radio, tv = false }: { zh: boolean; radio: boolean; tv?: boolean }) {
  const [topic, change] = useState(0);
  const [film, watch] = useState<number>();
  const pick = films.findIndex((f) => f.prompt === topic);
  function more() {
    change((i) => (i + 1) % topics.length);
    watch(undefined);
  }
  return (
    <div className="ny-camp">
      <div className="ny-flame-zone">
        <Bonfire />
      </div>
      <div className="ny-camp-body">
        <div className="ny-eyebrow">
          <Broadcast weight="bold" />
          CMI RADIO　 /　20:26
        </div>
        <h3>{zh ? "篝火夜聊" : "Fireside stories"}</h3>
        <div className="ny-tools ny-radio">
          <a
            className="ny-action"
            target="_blank"
            rel="noreferrer"
            href={(radio ? "" : "https://cmi.community") + "/radio?ch=talk"}
          >
            <Broadcast />
            {zh ? "打开社区电台" : "Open CMI Radio"}
            <ArrowSquareOut />
          </a>
          {!tv && <ToScreen zh={zh} scene="fire" />}
        </div>
        {radio && (
          <div className="ny-tuner">
            <RadioEntry zh={zh} />
          </div>
        )}
        <p className="ny-muted">
          {zh
            ? "开播时，这里会出现播放键。现场投屏建议静音。"
            : "Play appears when live. Keep the room screen muted."}
        </p>
        <div className="ny-question">
          <div className="ny-eyebrow">
            {zh ? "篝火话题" : "Fireside prompt"}　0{topic + 1}　/　0{topics.length}
          </div>
          <blockquote key={topic}>
            {zh && topic === 0 ? (
              <>
                2026 年，有哪<span className="ny-unit">一刻</span>你想再过一遍？
              </>
            ) : (
              topics[topic][zh ? 0 : 1]
            )}
          </blockquote>
          <div className="ny-tools">
            <button className="ny-link" onClick={more}>
              <Shuffle />
              {zh ? "换个话题" : "Next prompt"}
            </button>
            <button className="ny-link" onClick={() => watch(pick < 0 ? 1 : pick)}>
              <Play weight="fill" />
              {zh ? "放段视频" : "Watch a clip"}
            </button>
          </div>
        </div>
      </div>
      {film !== undefined && (
        <div className="ny-fire-movie">
          <FilmPlayer zh={zh} index={film} close={() => watch(undefined)} />
        </div>
      )}
    </div>
  );
}

export function Cinema({ zh, tv = false }: { zh: boolean; tv?: boolean }) {
  const [pick, choose] = useState(0);
  const [active, play] = useState(false);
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
            <FilmPlayer index={pick} zh={zh} close={() => play(false)} />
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
                {zh ? "加载影片" : "Load film"}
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
