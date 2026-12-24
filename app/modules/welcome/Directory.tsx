import { ArrowRight, ArrowUpRight, PaperPlaneTilt } from "@phosphor-icons/react/ssr";
import { PROJECTS } from "../../../tools/community-tools/projects.mjs";
import { CollectionIntro } from "./CollectionIntro";

const host = "https://tool.cmi.community";

export function Directory({ en, standalone = false, projects = PROJECTS }: {
  en: boolean;
  standalone?: boolean;
  projects?: typeof PROJECTS;
}) {
  const origin = standalone ? "" : host;
  return <main className="cm-collection cm-directory">
    <CollectionIntro title={en ? "Community tools" : "社区工具"}
      note={en ? "Everyday tools made by people in our community." : "社区伙伴做的小工具，帮你打理日常里的小事。"} />
    <section className="cm-project-list" aria-label={en ? "All tools" : "全部工具"}>
      {projects.map(project => {
        const creator = project.creator?.trim();
        const href = project.href ?? origin + project.prefix + (en ? "?lang=en" : "");
        const Icon = project.href ? ArrowUpRight : ArrowRight;
        return <article className="project" key={project.id}>
          <div className="cm-art" aria-hidden>
            {project.image ? <img src={origin + project.image} loading="lazy" alt="" /> : <PaperPlaneTilt size="42%" weight="duotone" />}
          </div>
          <div className="cm-tool-copy">
            <h2 lang="zh-CN">{project.name}{project.tagline && <small>{project.tagline}</small>}</h2>
            <p lang="zh-CN">{project.description}</p>
            {creator && <p className="creator"><span className="creator-label">{en ? "By" : "创作者"}</span>{creator}</p>}
            <a className="action" href={href} target={project.href ? "_blank" : undefined}
              rel={project.href ? "noopener noreferrer" : undefined}
              aria-label={en ? "Open " + project.name + (project.href ? " in a new tab" : "") : project.actionLabel + (project.href ? "（新标签页打开）" : "")}>
              {en ? "Open tool" : project.actionLabel}<Icon size={17} weight="bold" aria-hidden />
            </a>
          </div>
        </article>;
      })}
    </section>
    <p className="cm-credit">{en ? "Each tool is maintained by its creator. External links open in a new tab." : "每个工具由创作者维护。带 ↗ 的链接会在新标签页打开。"}</p>
  </main>;
}
