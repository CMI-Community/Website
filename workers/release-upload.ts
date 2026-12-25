import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { filename, prefix, prepend, record } from "./release-index";

const issuer = "https://token.actions.githubusercontent.com";
const audience = "https://cmi.community/api/release-visuals";
const keys = createRemoteJWKSet(new URL(issuer + "/.well-known/jwks"));
const repo = "CMI-Community/Website";
const root = repo + "/.github/workflows/";
const main = "refs/heads/main";
type Active = {sha: string; run: string};

export function isPublisher(c: JWTPayload, active: Active) {
  if (!/^[a-f0-9]{40}$/.test(active.sha) || !/^\d+$/.test(active.run) ||
      c.repository !== repo || c.repository_id !== "1255821287" || c.repository_owner_id !== "261988426" ||
      c.ref !== main || c.event_name !== "workflow_dispatch" || c.runner_environment !== "github-hosted") return false;
  const capture = root + "release-snapshots.yml@";
  const deploy = root + "deploy.yml@";
  // Only a main-branch archive dispatch can repair missing coverage. The
  // endpoint is append-only and the target must still match this live build.
  if (c.workflow_ref === capture + main) return c.sha === c.workflow_sha && typeof c.sha === "string";
  return c.workflow_ref === deploy + main && c.run_id === active.run && c.sha === active.sha &&
    c.workflow_sha === active.sha && c.job_workflow_sha === active.sha &&
    (c.job_workflow_ref === capture + main || c.job_workflow_ref === capture + active.sha);
}

const reply = (status: number, message: string) => new Response(message, { status, headers: {"cache-control":"no-store"} });

export async function acceptRelease(request: Request, env: CloudflareEnv) {
  const active = {sha: import.meta.env.VITE_RELEASE_SHA, run: import.meta.env.VITE_RELEASE_RUN};
  if (env.APP_ENV !== "production" || request.method !== "POST" || request.url !== audience) return reply(404,"Not found");
  const token = request.headers.get("Authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1];
  if (!token || token.length > 9000) return reply(401,"Authentication required");
  let claims;
  try {
    claims = (await jwtVerify(token, keys, {issuer,audience,algorithms:["RS256"],requiredClaims:["exp","iat","nbf"]})).payload;
  } catch { return reply(401,"Unverified issuer"); }
  if (!isPublisher(claims, active) || request.headers.get("X-Release-Sha") !== active.sha) return reply(403,"Release mismatch");
  const size = Number(request.headers.get("Content-Length"));
  if (!(size > 0 && size <= 6000000)) return reply(413,"Invalid payload size");
  if (request.headers.get("content-type") === "application/json") {
    const data = record.safeParse(await request.json().catch(()=>null));
    if (!data.success) return reply(422,"Invalid release");
    const entry = data.data;
    if (!entry.pictures.some(p=>p.key===entry.focus) ||
        ![390,1080].every(w=>entry.pictures.some(p=>p.key==="home"&&p.w===w))) return reply(422,"Incomplete release");
    return reply(200,await prepend(env.MEDIA,entry));
  }
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data;")) return reply(415,"Expected WebP batch");
  const form = await request.formData();
  const batch: [string, string | File][] = [];
  form.forEach((value,name)=>batch.push([name,value]));
  if (!batch.length || batch.length > 12) return reply(400,"Invalid batch");
  for (const [file,part] of batch) {
    if (!filename.safeParse(file).success || typeof part === "string" || part.type !== "image/webp" ||
        part.size < 20 || part.size > 1500000) return reply(400,"Invalid image");
    const bytes = await part.arrayBuffer();
    const head = new TextDecoder().decode(bytes.slice(0,12));
    const sha = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    const name = Array.from(sha.slice(0,16), n => n.toString(16).padStart(2,"0")).join("") + ".webp";
    if (file !== name || !head.startsWith("RIFF") || !head.endsWith("WEBP")) return reply(400,"Invalid content");
    await env.MEDIA.put(prefix + name,bytes,{
      onlyIf:{etagDoesNotMatch:"*"},
      httpMetadata:{contentType:"image/webp",cacheControl:"public, max-age=604800, immutable"},
    });
  }
  return reply(200,"ready");
}
