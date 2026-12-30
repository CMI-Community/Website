import { ArrowRight } from "@phosphor-icons/react/ssr";
import { eventPath, images } from "./season";
import "./festival.css";

export function NightSky() {
  return (
    <>
      <picture className="nye-scene" aria-hidden="true">
        <source
          media="(max-width: 1000px) and (max-resolution: 2dppx)"
          srcSet={images + "/campfire-md.webp?v=2"}
        />
        <img src={images + "/campfire.webp?v=2"} width="1881" height="836" fetchPriority="high" alt="" />
      </picture>
      <div className="nye-stars" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
    </>
  );
}

export function PaperPlane() {
  return (
    <svg className="nye-flight" width="214" height="96" viewBox="0 0 214 96" fill="none" aria-hidden="true">
      <path
        stroke="#ffe19a"
        strokeDasharray="5 6"
        strokeWidth="1.6"
        strokeLinecap="round"
        d="M2 86C49 93 119 70 92 47S47 105 149 47"
      />
      <g className="nye-plane" stroke="#f3b044" strokeLinejoin="round" strokeWidth="1.2">
        <path fill="#ffcf6c" d="M157 39 158 60 211 3Z" />
        <path fill="#fff6db" d="M211 3 134 33 157 40ZM211 3 164 44 185 59Z" />
        <path fill="#da7924" d="m158 60 6-16 8 6Z" />
      </g>
    </svg>
  );
}

export function Festival({ zh, midnight }: { zh: boolean; midnight: boolean }) {
  const href = eventPath + (zh ? "" : "?lang=en");
  return (
    <section className="nye-banner" aria-labelledby="nye-heading">
      <a className="nye-portal" href={href}>
        <NightSky />
        <div className="nye-front">
          <div className="nye-invite" data-new-year={midnight}>
            <p className="nye-overline">{zh ? "CMI 社区跨年庆典" : "CMI New Year’s Celebration"}</p>
            <h2 id="nye-heading">
              {zh ? (
                <>
                  <span>
                    <i>{midnight ? "2027" : "2026"}</i>，{midnight ? "元旦快乐" : "感谢有你"}
                  </span>
                  <span>
                    {midnight ? (
                      "新年再相聚"
                    ) : (
                      <>
                        一起迎接 <i>2027</i>
                      </>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span>{midnight ? "Happy New Year" : "Thank you, 2026"}</span>
                  <span>{midnight ? "Here’s to 2027" : "Welcome 2027"}</span>
                </>
              )}
              <PaperPlane />
            </h2>
            <div className="nye-button">
              <span className="nye-ticket-label">
                <b>CMI 2026</b>
                {midnight ? (zh ? "跨年活动回顾" : "Night recap") : zh ? "跨年活动实况" : "Live celebration"}
              </span>
              <span className="nye-ticket-go">
                {midnight ? (zh ? "回看跨年特辑" : "View recap") : zh ? "立即进入" : "Enter now"}
                <ArrowRight weight="bold" aria-hidden />
              </span>
            </div>
          </div>
        </div>
      </a>
    </section>
  );
}
