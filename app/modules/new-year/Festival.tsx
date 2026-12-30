import { ArrowRight, BookOpen, CalendarBlank, MapPin } from "@phosphor-icons/react/ssr";
import { eventPath, images } from "./season";
import "./festival.css";

export function NightSky() {
  return <>
    <picture className="nye-scene" aria-hidden="true">
      <source media="(max-width: 1000px) and (max-resolution: 2dppx)" srcSet={images + "/campfire-md.webp?v=2"} />
      <img src={images + "/campfire.webp?v=2"} width="1881" height="836" fetchPriority="high" alt="" />
    </picture>
    <div className="nye-stars" aria-hidden="true">
      {Array.from({length: 12}, (_, i) => <i key={i} />)}
    </div>
  </>;
}

export function PaperPlane() {
  return <svg className="nye-flight" width="214" height="96" viewBox="0 0 214 96" fill="none" aria-hidden="true">
    <path stroke="#ffe19a" strokeDasharray="5 6" strokeWidth="1.6" strokeLinecap="round" d="M2 86C49 93 119 70 92 47S47 105 149 47" />
    <g className="nye-plane" stroke="#f3b044" strokeLinejoin="round" strokeWidth="1.2">
      <path fill="#ffcf6c" d="M157 39 158 60 211 3Z"/>
      <path fill="#fff6db" d="M211 3 134 33 157 40ZM211 3 164 44 185 59Z"/>
      <path fill="#da7924" d="m158 60 6-16 8 6Z"/>
    </g>
  </svg>;
}

export function FestivalTitle({ zh }: { zh: boolean }) {
  return zh
    ? <img className="nye-lettering" src={images + "/title.svg"} width="658" height="281" alt="明年再长大，今晚先胡闹！" />
    : <span className="nye-type">Grow up tomorrow.<em>Play tonight!</em></span>;
}

export function Festival({ zh, midnight }: { zh: boolean; midnight: boolean }) {
  const href = eventPath + (zh ? "" : "?lang=en");
  return <section className="nye-banner" aria-labelledby="nye-heading">
    <NightSky />
    <div className="nye-front">
      <div className="nye-invite">
        <p className="nye-overline">
          {midnight ? (zh ? "新年快乐 · 2027" : "Happy New Year · 2027") :
            (zh ? "CMI 社区 · 2026 跨年夜" : "CMI · New Year’s Eve 2026")}
        </p>
        <h2 id="nye-heading"><FestivalTitle zh={zh} /><PaperPlane /></h2>
        <div className="nye-when">
          <span><CalendarBlank weight="bold" />{zh ? "12 月 31 日 · 周四" : "Thu, 31 Dec"}</span>
          <span><MapPin weight="bold" />{zh ? "清迈 CMI Studio" : "CMI Studio, Chiang Mai"}</span>
        </div>
        <div className="nye-actions">
          <a className="nye-button" href={href}>
            {midnight ? (zh ? "回看跨年特辑" : "Night recap") : (zh ? "进入跨年活动" : "Event guide")}
            <ArrowRight size={21} weight="bold" aria-hidden />
          </a>
          <a className="nye-read" href={href + "#comics"}>
            <BookOpen size={22} aria-hidden />{zh ? "读跨年漫画" : "Read comics"}
          </a>
        </div>
      </div>
    </div>
  </section>;
}
