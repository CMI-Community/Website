export { NewYearRoom } from "./new-year-room";
import { newYearApi } from "./new-year";
import { countPublicAction } from "./public-counts";
import { placesApi } from "./places-api";
import { handleStudio } from "./studio";
import { createRequestHandler, RouterContextProvider } from "react-router";
import { cloudflareContext } from "../app/shared/cloudflare-context";
import { handleCapture } from "./capture";
import { handleActivityApi } from "./activity-api";
import { handleEventMedia } from "./event-media";
import { handleCommunityContentApi, handleCommunityMedia } from "./community-content";
import { handleBlogApi } from "./blog-api";
import { handleBlogMedia } from "./blog-media";
import { publicPhotoAsset } from "./photo-media";
import { publicPosterColorImage } from "./poster-media";
import { handleV1Api } from "./api";
import { createAuth } from "./auth";
import { glassApi } from "./glass-api";
import { handleFeedback } from "./feedback";
import { withApiHeaders } from "./lib/http";
import { acceptRelease } from "./release-upload";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

type SocialProvider = "google" | "github";

function loginCallbackURL(url: URL): string {
  const returnTo = url.searchParams.get("returnTo");
  if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
    return new URL(returnTo, url.origin).toString();
  }
  return new URL("/archive/posters", url.origin).toString();
}

async function socialLoginRedirect(
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext,
  provider: SocialProvider,
): Promise<Response> {
  if (request.method !== "GET") {
    return withApiHeaders(
      new Response(JSON.stringify({ error: { code: "METHOD_NOT_ALLOWED", message: "只支持 GET。" } }), {
        status: 405,
        headers: { "content-type": "application/json; charset=utf-8", allow: "GET" },
      }),
    );
  }

  const url = new URL(request.url);
  const authRequest = new Request(new URL("/api/auth/sign-in/social", url.origin), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: url.origin,
      "user-agent": request.headers.get("user-agent") ?? "CMI login bridge",
      "cf-connecting-ip": request.headers.get("cf-connecting-ip") ?? "",
    },
    body: JSON.stringify({ provider, callbackURL: loginCallbackURL(url) }),
  });
  const authResponse = await createAuth(env, ctx).handler(authRequest);
  if (!authResponse.ok) return withApiHeaders(authResponse);

  const payload = (await authResponse.json()) as { url?: string };
  if (!payload.url) {
    return withApiHeaders(
      new Response(
        JSON.stringify({ error: { code: "OAUTH_START_FAILED", message: "登录入口暂时不可用。" } }),
        { status: 502, headers: { "content-type": "application/json; charset=utf-8" } },
      ),
    );
  }

  const headers = new Headers(authResponse.headers);
  headers.set("location", payload.url);
  headers.set("cache-control", "no-store");
  return withApiHeaders(new Response(null, { status: 302, headers }));
}

function canonicalRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  if (url.hostname !== "www.cmi.community") return null;
  url.protocol = "https:";
  url.hostname = "cmi.community";
  url.port = "";
  return Response.redirect(url.toString(), 308);
}

async function publicProjectAsset(request: Request, env: CloudflareEnv): Promise<Response | null> {
  const url = new URL(request.url);
  const match = url.pathname.match(
    /^\/media\/(projects\/waytoagi\/26-lanna-museum\/v1\/[a-zA-Z0-9][a-zA-Z0-9._/-]{0,1023})$/,
  );
  if (!match) return null;
  if (match[1].includes("..") || match[1].includes("//")) {
    return new Response("Not found", { status: 404 });
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  }

  const object = await env.MEDIA.get(match[1]);
  if (!object) return new Response("Not found", { status: 404 });
  if (match[1].includes("/archive/media/")) {
    const publicMedia = await env.DB.prepare(
      `SELECT 1
       FROM media_assets ma
       JOIN project_archive_media pam ON pam.media_asset_id = ma.id
       JOIN project_archive_entries pae ON pae.id = pam.entry_id
       WHERE ma.object_key = ?
         AND ma.status = 'ready'
         AND ma.rights_status = 'cleared'
         AND pae.status = 'published'
         AND pae.rights_status = 'cleared'
       LIMIT 1`,
    ).bind(match[1]).first();
    if (!publicMedia) return new Response("Not found", { status: 404 });
  }
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("etag", object.httpEtag);
  headers.set("x-content-type-options", "nosniff");
  return new Response(request.method === "HEAD" ? null : object.body, { headers });
}


export default {
  async fetch(request, env, ctx) {
    const redirect = canonicalRedirect(request);
    if (redirect) return redirect;

    const url = new URL(request.url);
    if (/^\/api\/v1\/nye(?:\/|$)/.test(url.pathname)) {
      const response = await newYearApi(request, env, ctx);
      return response.webSocket ? response : withApiHeaders(response);
    }
    if (url.pathname === "/api/v1/public-counts") return withApiHeaders(await countPublicAction(request, env));
    if (/^\/api\/v1\/(admin\/)?places(?:\/|$)/.test(url.pathname))
      return withApiHeaders(await placesApi(request,env,ctx));
    if (url.pathname==="/admin/studio" || url.pathname.startsWith("/api/v1/admin/studio/")) return withApiHeaders(await handleStudio(request,env,ctx));
    if (url.pathname.startsWith("/api/glass/")) return withApiHeaders(await glassApi(request, env));
    if (url.pathname === "/api/release-visuals") return acceptRelease(request, env);
    if (url.pathname.startsWith("/api/v1/") && url.pathname.includes("/inbox/")) {
      const capture = await handleCapture(request,env,ctx);
      if (capture) return withApiHeaders(capture);
    }
    const blogMedia = await handleBlogMedia(request, env);
    if (blogMedia) return blogMedia;
    const blogApi = await handleBlogApi(request, env, ctx);
    if (blogApi) return withApiHeaders(blogApi);
    const communityMedia = await handleCommunityMedia(request, env);
    if (communityMedia) return communityMedia;
    const communityApi = await handleCommunityContentApi(request, env, ctx);
    if (communityApi) return withApiHeaders(communityApi);
    const posterColorImage = await publicPosterColorImage(request, env);
    if (posterColorImage) return posterColorImage;
    const photoAsset = await publicPhotoAsset(request, env);
    if (photoAsset) return photoAsset;
    const projectAsset = await publicProjectAsset(request, env);
    if (projectAsset) return projectAsset;
    // Former public activity paths are permanently closed in this Worker.
    // Existing R2 public-domain copies must be withdrawn during the approved cutover.
    if (url.pathname.startsWith("/media/activities/")) {
      return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
    }
    const eventMedia = await handleEventMedia(request, env);
    if (eventMedia) return eventMedia;
    const activityApi = await handleActivityApi(request, env, ctx);
    if (activityApi) return withApiHeaders(activityApi);
    const socialLogin = url.pathname.match(/^\/login\/(google|github)$/);
    if (socialLogin) {
      return socialLoginRedirect(request, env, ctx, socialLogin[1] as SocialProvider);
    }
    if (url.pathname.startsWith("/api/auth/")) {
      return withApiHeaders(await createAuth(env, ctx).handler(request));
    }
    if (url.pathname === "/api/feedback" || url.pathname.startsWith("/api/feedback/")) {
      return withApiHeaders(await handleFeedback(request, env));
    }
    if (url.pathname.startsWith("/api/v1/")) {
      return withApiHeaders(await handleV1Api(request, env, ctx));
    }

    const routerContext = new RouterContextProvider();
    routerContext.set(cloudflareContext, { env, ctx });
    const response = await requestHandler(request, routerContext);
    if (url.pathname === "/" || url.pathname === "/archive/posters" || url.pathname.startsWith("/events/") || url.pathname.startsWith("/admin")) {
      const headers = new Headers(response.headers);
      headers.set("cache-control", "no-store");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    }
    return response;
  },
} satisfies ExportedHandler<CloudflareEnv>;
