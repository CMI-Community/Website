import { Navigation } from "../modules/welcome/Navigation";
import { redirect, useLocation } from "react-router";
import type { Route } from "./+types/program";
import { cloudflareContext } from "../shared/cloudflare-context";
import { loadPublicPosterCatalog } from "../modules/activities/event-public";
import { programPosters } from "../modules/welcome/catalog";
import { directProgramUrls, isProgram, programs, programUrl, titleFor, type Language } from "../modules/welcome/programs";
import { ProgramPage, marketHasEnded } from "../modules/welcome/Welcome";

export const headers = () => ({ "Cache-Control": "no-store" });
export async function loader({ request, params, context }: Route.LoaderArgs) {
  const slug = params.slug;
  if (!isProgram(slug)) throw new Response("Program not found", { status: 404 });
  const direct = directProgramUrls[slug];
  const lang: Language = new URL(request.url).searchParams.get("lang") === "zh" ? "zh" : "en";
  if (direct) throw redirect(programUrl(slug, lang));
  const { env } = context.get(cloudflareContext);
  const catalog = await loadPublicPosterCatalog(env).catch(() => ({ posters: [], unavailable: true }));
  return { slug, lang, items: programPosters(slug, catalog.posters), unavailable: catalog.unavailable, ended: marketHasEnded(Date.now()) };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: "CMI Community" }];
  const { slug, lang } = loaderData;
  const title = titleFor(slug, lang) + " · Chiang Mai";
  return [
    { title },
    { name: "description", content: programs[slug].description[lang] },
    { property: "og:title", content: title },
    { property: "og:image", content: "https://cmi.community/welcome/" + programs[slug].art + ".webp" },
    { tagName: "link", rel: "canonical", href: new URL(programUrl(slug, lang), "https://cmi.community").href },
  ];
}

export default function Program({ loaderData }: Route.ComponentProps) {
  return <ProgramPage key={loaderData.slug} {...loaderData} />;
}

export function ErrorBoundary() {
  const zh = new URLSearchParams(useLocation().search).get("lang") === "zh";
  return <><Navigation lang={zh ? "zh" : "en"} current="missing" /><main className="system-state">
    <h1>{zh ? "栏目暂不可用" : "Program unavailable"}</h1>
    <a href={programUrl(undefined, zh ? "zh" : "en") + "#programs"}>{zh ? "返回全部栏目" : "Back to all programs"}</a>
  </main></>;
}
