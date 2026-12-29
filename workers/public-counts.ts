import { actions, contactActions, mainPages, programPages, sources } from "../app/modules/welcome/public-counts";

type Environment = Pick<CloudflareEnv, "APP_ENV" | "DB" | "PUBLIC_COUNTS">;

const upsert = 'INSERT INTO public_counts (day,environment,site,audience,page,source,action,total,contact_pages) ' +
  "VALUES (date('now'),?,?,?,?,?,?,1,?) ON CONFLICT(day,environment,site,audience,page,source,action) " +
  "DO UPDATE SET total=total+1,contact_pages=contact_pages+excluded.contact_pages";

export async function countPublicAction(request: Request, env: Environment): Promise<Response> {
  const url = new URL(request.url);
  const h = request.headers;
  const reply = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store", Allow: "POST" } });
  if (request.method !== "POST") return reply(405);
  const program = url.origin === "https://program.cmi.community";
  const local = env.APP_ENV === "development" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const allowed = env.APP_ENV === "production" ? program || url.origin === "https://cmi.community"
    : env.APP_ENV === "staging" ? url.origin === "https://staging.cmi.community" : local;
  if (!allowed || h.get("origin") !== url.origin || (h.has("sec-fetch-site") && h.get("sec-fetch-site") !== "same-origin")) return reply(403);
  if (h.get("DNT") === "1" || h.get("Sec-GPC") === "1") return reply(204);
  const raw = h.get("x-cmi-count") || "";
  if (url.search || raw.length > 72 || Number(h.get("content-length")) > 0) return reply(400);
  // Some proxies expose a readable stream even for an empty POST. Never
  // buffer a request body or interpret it as a payload.
  if (request.body) {
    const reader = request.body.getReader();
    try {
      if (!(await reader.read()).done) {
        void reader.cancel().catch(() => {});
        return reply(400);
      }
    } catch { return reply(400); } finally { reader.releaseLock(); }
  }
  const fields = raw.split("|");
  const [page, source, action, automation, first] = fields;
  const site = program || (local && h.get("x-cmi-local-site") === "program") ? "program" : "main";
  const pages: readonly string[] = site === "program" ? programPages : mainPages;
  if (fields.length !== 5 || !pages.includes(page) || !sources.some(x => x === source) ||
    !actions.some(x => x === action) || !["0", "1"].includes(automation) || !["0", "1"].includes(first) ||
    (first === "1" && !contactActions.some(x => x === action))) return reply(400);
  const ua = h.get("user-agent") || "";
  const audience = automation === "1" || /playwright|headlesschrome|puppeteer|selenium/i.test(ua)
    ? "test" : /bot\b|crawler|spider|bingpreview|facebookexternalhit|chatgpt-user|slurp/i.test(ua) ? "crawler" : "browser";
  try {
    // A coarse edge cap to bound public write volume. Never use a visitor identifier as key.
    if (!(await env.PUBLIC_COUNTS.limit({ key: site + "-" + audience })).success) return reply(429);
    await env.DB.prepare(upsert).bind(env.APP_ENV, site, audience, page, source, action, Number(first)).run();
    return reply(204);
  } catch {
    return reply(503);
  }
}
