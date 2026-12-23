import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { ContactDetails, contactTitles } from "../modules/welcome/ContactDetails";
import { Brand } from "../modules/welcome/Navigation";
import { contactUrl, isProgram, programUrl, type Language, type ContactTopic } from "../modules/welcome/programs";
import type { Route } from "./+types/contact";

export const headers = () => ({ "Cache-Control": "no-store" });

export function loader({ request }: Route.LoaderArgs) {
  const query = new URL(request.url).searchParams;
  const lang: Language = query.get("lang") === "zh" ? "zh" : "en";
  const key = query.get("topic");
  const topic: ContactTopic = key === "group" || key === "printing" || key === "partnership" ? key : "general";
  const program = query.get("program") ?? "";
  const slug = isProgram(program) ? program : undefined;
  return { lang, topic, slug };
}

export function meta({ loaderData }: Route.MetaArgs) {
  const title = loaderData ? contactTitles[loaderData.topic][loaderData.lang] : "Contact us";
  return [{ title: title + " · CMI Community" }, { name: "robots", content: "noindex,follow" }];
}

export default function ContactPage({ loaderData }: Route.ComponentProps) {
  const { lang, topic, slug } = loaderData;
  const zh = lang === "zh";
  return <div className="cm-shell cm-contact-page">
    <header className="cm-header"><nav className="cm-wrap cm-navigation" aria-label={zh ? "主导航" : "Main navigation"}>
      <Brand lang={lang} />
      <div className="cm-language">
        <a lang="en" className={zh ? "" : "active"} href={contactUrl("en", topic, slug)}>EN</a>
        <a lang="zh-CN" className={zh ? "active" : ""} href={contactUrl("zh", topic, slug)}>中文</a>
      </div>
    </nav></header>
    <main className="cm-wrap">
      <ContactDetails lang={lang} topic={topic} slug={slug} standalone />
      <a className="cm-text-link" href={programUrl(undefined, lang)}><ArrowLeft size={17} />{zh ? "返回社区首页" : "Back to CMI Community"}</a>
    </main>
  </div>;
}
