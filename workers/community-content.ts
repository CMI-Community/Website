import {
  HttpError,
  isHttpError,
  json,
  methodNotAllowed,
  parseJson,
} from "./lib/http";
import {
  authenticateIntegration,
  requireEventAdmin,
  requireSameOrigin,
  requirePermission,
} from "./integration-auth";
import {
  getEventSeriesMemberships,
  getPhoto,
  PHOTO_SELECT,
  getSeries,
  listPhotos,
  listSeries,
} from "../app/modules/community-content/content-repository.server";
import {
  importLegacyPhotos,
  saveEventSeries,
  savePhoto,
  saveSeries,
  verifiedMedia,
} from "../app/modules/community-content/content-service.server";
import {
  listArchiveEvents,
  saveArchiveEvent,
} from "../app/modules/community-content/archive-repository.server";

import {
  readPhotoUpload,
  type PhotoActor,
} from "../app/modules/community-content/photo-upload.server";
import type { CommunityPhoto } from "../app/modules/community-content/content-schema";

function version(request: Request): number {
  const value = request.headers.get("if-match");
  if (!value)
    throw new HttpError(
      428,
      "PRECONDITION_REQUIRED",
      "请提供当前内容版本后再保存。",
    );
  const match = value.match(/^"v(0|[1-9][0-9]*)"$/);
  if (!match || !Number.isSafeInteger(Number(match[1])))
    throw new HttpError(400, "INVALID_ETAG", "内容版本格式无效。");
  return Number(match[1]);
}

function photoView(
  photo: Omit<CommunityPhoto, "url" | "thumbnailUrl">,
  base: string,
) {
  const {
    id,
    alt,
    status,
    seriesId,
    eventId,
    sortOrder,
    width,
    height,
    version,
    createdAt,
    updatedAt,
  } = photo;
  const path = base + "/" + encodeURIComponent(id);
  return {
    id,
    alt,
    status,
    seriesId,
    eventId,
    sortOrder,
    width,
    height,
    version,
    createdAt,
    updatedAt,
    url: path + "/image",
    thumbnailUrl: path + "/preview",
  };
}

async function photoAsset(
  request: Request,
  env: CloudflareEnv,
  photo: CommunityPhoto,
  preview: boolean,
) {
  const legacyPath = preview ? photo.legacyThumbnailPath : photo.legacyFullPath;
  const mediaId = (preview && photo.thumbnailMediaId) || photo.mediaId;
  const media = mediaId ? await verifiedMedia(env.DB, mediaId) : null;
  const object = legacyPath
    ? await env.MEDIA.get(legacyPath)
    : media && env.EVENT_MEDIA
      ? await env.EVENT_MEDIA.get(media.objectKey)
      : null;
  if (!object) throw new HttpError(404, "PHOTO_NOT_FOUND", "图片暂时不可用。");
  return new Response(request.method === "HEAD" ? null : object.body, {
    headers: {
      "content-type": media?.mimeType ?? "image/webp",
      "content-length": String(object.size),
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}

async function photos(
  request: Request,
  env: CloudflareEnv,
  actor: PhotoActor,
  id?: string,
  asset?: string,
) {
  const machine = "id" in actor ? actor : null;
  const base = machine
    ? "/api/v1/integrations/" + machine.source + "/photos"
    : "";
  const result = (photo: CommunityPhoto, status = 200) =>
    json(
      { photo: machine ? photoView(photo, base) : photo },
      { status, headers: { ETag: '"v' + photo.version + '"' } },
    );
  if (machine && machine.scope.type !== "photos")
    throw new HttpError(403, "SCOPE_FORBIDDEN", "需要图库密钥。");
  if (id === "import-legacy" && !("id" in actor) && !asset) {
    if (request.method !== "POST") return methodNotAllowed(["POST"]);
    return json(await importLegacyPhotos(env, actor));
  }
  if (asset && !["GET", "HEAD"].includes(request.method))
    return methodNotAllowed(["GET", "HEAD"]);
  if (request.method === "GET" || (asset && request.method === "HEAD")) {
    if (machine) requirePermission(machine, "photos:read");
    if (!id) {
      if (!machine) return json({ photos: await listPhotos(env.DB) });
      const params = new URL(request.url).searchParams;
      const limit = Number(params.get("limit") ?? "50");
      const cursor = params.get("after") ?? "";
      if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100 ||
        cursor.length > 160
      )
        throw new HttpError(
          400,
          "INVALID_PAGE",
          "limit 需为 1 至 100 的整数，after 为上一页游标。",
        );
      const rows = (
        await env.DB.prepare(
          PHOTO_SELECT + " WHERE p.id>? ORDER BY p.id LIMIT ?",
        )
          .bind(cursor, limit + 1)
          .all<Omit<CommunityPhoto, "url" | "thumbnailUrl">>()
      ).results;
      return json({
        photos: rows.slice(0, limit).map((row) => photoView(row, base)),
        nextCursor: rows.length > limit ? rows[limit - 1].id : null,
      });
    }
    const item = await getPhoto(env.DB, id);
    if (!item) throw new HttpError(404, "PHOTO_NOT_FOUND", "照片不存在。");
    return asset
      ? photoAsset(request, env, item, asset === "preview")
      : result(item);
  }
  if (
    (request.method === "POST" && !id) ||
    (request.method === "PATCH" && id)
  ) {
    if (machine) {
      requirePermission(machine, "photos:write");
      if (id) requirePermission(machine, "photos:read");
    }
    const expected = id ? version(request) : undefined;
    const multipart = request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("multipart/form-data");
    if (multipart && !env.EVENT_MEDIA)
      throw new HttpError(503, "MEDIA_UNAVAILABLE", "照片存储不可用。");
    const upload = multipart
      ? await readPhotoUpload(request, actor, env.EVENT_MEDIA)
      : undefined;
    const raw = upload ? upload.raw : await parseJson(request);
    return result(
      await savePhoto(env.DB, actor, raw, id, expected, upload),
      id ? 200 : 201,
    );
  }
  return methodNotAllowed(id ? ["GET", "PATCH"] : ["GET", "POST"]);
}
export async function handleCommunityContentApi(
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext,
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const match = path.match(
    /^\/api\/v1\/admin\/(series|photos|event-series|archive-events)(?:\/([^/]+))?(?:\/(preview|image))?$/,
  );
  const integration = path.match(
    /^\/api\/v1\/integrations\/([a-z0-9][a-z0-9-]{1,63})\/photos(?:\/([a-zA-Z0-9_-]{1,160}))?(?:\/(preview|image))?$/,
  );
  if (!match && !integration) return null;
  try {
    if (integration) {
      const key = await authenticateIntegration(request, env, integration[1]);
      return await photos(request, env, key, integration[2], integration[3]);
    }
    if (!match) return null;
    requireSameOrigin(request);
    const actor = await requireEventAdmin(request, env, ctx);
    const resource = match[1],
      id = match[2] ? decodeURIComponent(match[2]) : undefined;
    if (resource === "photos")
      return await photos(request, env, actor, id, match[3]);
    if (match[3]) throw new HttpError(404, "NOT_FOUND", "接口不存在。");
    if (request.method === "GET") {
      if (resource === "series") {
        if (!id) return json({ series: await listSeries(env.DB) });
        const series = await getSeries(env.DB, id);
        if (!series)
          throw new HttpError(404, "SERIES_NOT_FOUND", "栏目不存在。");
        return json({ series }, { headers: { ETag: `"v${series.version}"` } });
      }
      if (resource === "event-series" && !id)
        return json({ memberships: await getEventSeriesMemberships(env.DB) });
      if (resource === "archive-events") {
        const events = await listArchiveEvents(env);
        if (!id) return json({ events });
        const event = events.find((event) => event.id === id);
        if (!event)
          throw new HttpError(404, "EVENT_NOT_FOUND", "历史活动不存在。");
        return json({ event }, { headers: { ETag: `"v${event.version}"` } });
      }
    }
    if (request.method === "POST" && !id && resource === "series") {
      const series = await saveSeries(env.DB, actor, await parseJson(request));
      return json(
        { series },
        { status: 201, headers: { ETag: `"v${series.version}"` } },
      );
    }
    if (request.method === "PATCH" && id) {
      const expected = version(request),
        raw = await parseJson(request);
      if (resource === "series") {
        const series = await saveSeries(env.DB, actor, raw, id, expected);
        return json({ series }, { headers: { ETag: `"v${series.version}"` } });
      }
      if (resource === "event-series") {
        const membership = await saveEventSeries(
          env.DB,
          actor,
          id,
          raw,
          expected,
        );
        return json(
          { membership },
          { headers: { ETag: `"v${membership.version}"` } },
        );
      }
      const event = await saveArchiveEvent(env, actor, id, raw, expected);
      return json({ event }, { headers: { ETag: `"v${event.version}"` } });
    }
    return methodNotAllowed(id ? ["GET", "PATCH"] : ["GET", "POST"]);
  } catch (error) {
    return json(
      {
        error: {
          code: isHttpError(error) ? error.code : "INTERNAL_ERROR",
          message: isHttpError(error)
            ? error.message
            : "操作未完成，请稍后重试。",
        },
      },
      { status: isHttpError(error) ? error.status : 500 },
    );
  }
}
export async function handleCommunityMedia(
  request: Request,
  env: CloudflareEnv,
): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const photoMatch = path.match(
    /^\/media\/community\/photos\/([a-zA-Z0-9-]{1,160})$/,
  );
  const seriesMatch = path.match(
    /^\/media\/community\/series\/([a-zA-Z0-9-]{1,160})\/logo$/,
  );
  if (!photoMatch && !seriesMatch) return null;
  if (!["GET", "HEAD"].includes(request.method))
    return methodNotAllowed(["GET", "HEAD"]);
  let mediaId: string | null = null;
  if (photoMatch) {
    const photo = await getPhoto(env.DB, photoMatch[1], true);
    if (!photo)
      return new Response("Not found", {
        status: 404,
        headers: { "cache-control": "no-store" },
      });
    try {
      return await photoAsset(
        request,
        env,
        photo,
        new URL(request.url).searchParams.get("thumbnail") === "1",
      );
    } catch {
      return new Response("Not found", {
        status: 404,
        headers: { "cache-control": "no-store" },
      });
    }
  }
  if (seriesMatch)
    mediaId =
      (await getSeries(env.DB, seriesMatch[1], true))?.logoMediaId ?? null;
  if (!mediaId || !env.EVENT_MEDIA)
    return new Response("Not found", {
      status: 404,
      headers: { "cache-control": "no-store" },
    });
  try {
    const media = await verifiedMedia(env.DB, mediaId);
    const object = await env.EVENT_MEDIA.get(media.objectKey);
    if (!object)
      return new Response("Not found", {
        status: 404,
        headers: { "cache-control": "no-store" },
      });
    return new Response(request.method === "HEAD" ? null : object.body, {
      headers: {
        "content-type": media.mimeType,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", {
      status: 404,
      headers: { "cache-control": "no-store" },
    });
  }
}
