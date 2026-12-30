import { ArrowDown, ArrowDownRight, ArrowUp, ArrowUpRight, DownloadSimple } from "@phosphor-icons/react/ssr";
import { eventPath, images } from "./season";
import content from "./invitation.json";

function Picture({ n }: { n: number }) {
  const { file, alt, width, height } = content.pictures[n - 1];
  const src = images + "/article/" + file;
  const image = <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" />;
  if (n < 4 || n === 10 || n === 14) return <div className="nye-cut" data-picture={n}>{image}</div>;
  return <a className="nye-print" href={src} data-picture={n} aria-label={"查看大图 · " + alt}>{image}</a>;
}

function Paragraph({ block }: { block: string | number }) {
  if (typeof block === "number") return <Picture n={block} />;
  if (block === "✶") return <div className="nye-ornament" aria-hidden>✶</div>;
  if (/^[❶❷❸]|^围坐夜聊/.test(block)) return <h4>{block}</h4>;
  return <p className={/^\p{Extended_Pictographic}/u.test(block) ? "nye-list-line" : undefined}>{block}</p>;
}

export function Invitation({ closed }: { closed: boolean }) {
  const { intro, chapters, details } = content;
  return <article lang="zh-CN" className="nye-article" aria-labelledby="invitation-title">
    <header id="invitation">
      <div className="nye-byline">原创　CMI <span>2026.12.31</span></div>
      <h2 id="invitation-title">{content.title}</h2>
      <p>{content.subtitle}</p>
      <Picture n={1}/>
      <div className="nye-notice">
        <b>{intro[1]} · {intro[2]}</b>
        <div>{intro[3]}　{intro[4]}</div>
        <strong>{intro[5]}<wbr/>{intro[6]}</strong>
      </div>
      {intro.slice(7,10).map(block => <Paragraph key={block} block={block} />)}
      {closed ? <p className="nye-closed">活动已结束，以下为当时的邀请函和报名说明。</p> :
        <a className="nye-skip" href="#join">{intro[10]}</a>}
      <Picture n={2}/>
    </header>
    <section id="schedule">
      <h2>{content.day}</h2>
      <p>以下为清迈时间。北京时间比清迈快一小时。</p>
      <ol>{chapters.flatMap(c => [
        c.id === "fire" && <li key="radio"><a href={eventPath+"#fire"}><b>19:00</b><span>CMI 社区电台全站开播</span><ArrowDownRight aria-hidden weight="bold"/></a></li>,
        <li key={c.id}><a href={"#" + c.id}><b>{c.time}</b><span>{c.summary}</span><ArrowDownRight aria-hidden weight="bold"/></a></li>
      ])}</ol>
      <Picture n={3}/>
    </section>
    {chapters.map(c => <section id={c.id} key={c.id} className="nye-chapter">
      <div className="nye-stamp">{c.when}</div>
      <h3>{c.title}</h3>
      {c.body.map(block => <Paragraph key={block} block={block}/>)}
    </section>)}
    <section id="join">
      <h2>{closed ? "现场须知 · 活动已结束" : "现场须知"}</h2>
      {!closed && <a className="nye-skip" href="#poster">直接看报名二维码 <ArrowDown size={16}/></a>}
      <Picture n={12}/>
      <a className="nye-maplink" rel="noopener noreferrer" target="_blank"
        href="https://www.google.com/maps/search/?api=1&query=CMI%20Studio%20Chiang%20Mai">
        在 Google 地图搜索 CMI Studio <ArrowUpRight aria-hidden weight="bold"/>
      </a>
      <div id="poster">
        <h3>{closed ? "活动海报 · 报名已结束" : details[1]}</h3>
        <Picture n={13}/>
        {!closed && <a className="nye-maplink" download="CMI-20261231.jpg" href={images + "/article/" + content.pictures[12].file}>
          <DownloadSimple weight="bold" aria-hidden/>保存活动海报
        </a>}
      </div>
      <div className="nye-signoff">
        {details.slice(3).map(block => <Paragraph key={block} block={block} />)}
      </div>
    </section>
    <a href={eventPath+"#comics"} className="nye-top"><ArrowUp/> 回到跨年漫画</a>
  </article>;
}
