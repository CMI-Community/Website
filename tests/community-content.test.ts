import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { photoClient, prepareFiles } from "../scripts/photo-client.mjs";
import { Miniflare } from "miniflare";
import { createAuth } from "../workers/auth";
import sharp from "sharp";
import { handleApiKeys, requireEventAdmin } from "../workers/integration-auth";
import {
  handleCommunityContentApi,
  handleCommunityMedia,
} from "../workers/community-content";
import { publicPhotoAsset } from "../workers/photo-media";
import {
  loadMuseumPhotoCatalog,
  listPhotos,
} from "../app/modules/community-content/content-repository.server";
import { saveSeries } from "../app/modules/community-content/content-service.server";
import { listArchiveEvents, listSeriesArchiveEvents } from "../app/modules/community-content/archive-repository.server";
import { loadPublicPosterCatalog } from "../app/modules/activities/event-public";
import type {
  CommunityPhoto,
  CommunitySeries,
} from "../app/modules/community-content/content-schema";

describe("社区内容管理（真实隔离 D1/R2）", () => {
  let mf: Miniflare,
    env: CloudflareEnv,
    db: D1Database,
    cookie = "";
  let series: CommunitySeries, photo: CommunityPhoto;
  const ctx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;
  const email = "community-admin@example.com";
  function req(
    path: string,
    method = "GET",
    body?: unknown,
    headers: Record<string, string> = {},
  ) {
    return new Request(`http://localhost:5173${path}`, {
      method,
      headers: {
        cookie,
        origin: "http://localhost:5173",
        "content-type": "application/json",
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }
  async function api(
    path: string,
    method = "GET",
    body?: unknown,
    headers: Record<string, string> = {},
  ) {
    const response = (await handleCommunityContentApi(
      req(`/api/v1/admin${path}`, method, body, headers),
      env,
      ctx,
    ))!;
    return {
      response,
      body: (await response.json()) as {
        series: CommunitySeries;
        photo: CommunityPhoto;
        imported: number;
        total: number;
        membership: {
          eventId: string;
          seriesId: string | null;
          version: number;
        };
        event: { version: number; status: string; eventTime: string };
        error: { code: string };
      },
    };
  }
  beforeAll(async () => {
    mf = new Miniflare({
      modules: true,
      script: "export default {fetch(){return new Response('ok')}}",
      compatibilityDate: "2026-08-01",
      d1Databases: ["DB"],
      r2Buckets: ["MEDIA", "EVENT_MEDIA"],
    });
    db = (await mf.getD1Database("DB")) as unknown as D1Database;
    for (const file of readdirSync("migrations")
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      for (const statement of readFileSync(`migrations/${file}`, "utf8")
        .replace(/^--.*$/gm, "")
        .split(/;\s*(?:\n|$)/)
        .filter((value) => value.trim()))
        await db.prepare(statement).run();
    }
    env = {
      DB: db,
      MEDIA: await mf.getR2Bucket("MEDIA"),
      EVENT_MEDIA: await mf.getR2Bucket("EVENT_MEDIA"),
      APP_ENV: "development",
      BETTER_AUTH_URL: "http://localhost:5173",
      BETTER_AUTH_SECRET: "local-test-secret-at-least-32-characters",
      EVENT_ADMIN_EMAIL: email,
    } as unknown as CloudflareEnv;
    const otp = "381762",
      now = new Date().toISOString();
    await db
      .prepare(
        "INSERT INTO auth_verifications(id,identifier,value,expiresAt,createdAt,updatedAt) VALUES(?,?,?,?,?,?)",
      )
      .bind(
        crypto.randomUUID(),
        `sign-in-otp-${email}`,
        `${createHash("sha256").update(otp).digest("base64url")}:0`,
        new Date(Date.now() + 300_000).toISOString(),
        now,
        now,
      )
      .run();
    const signed = await createAuth(env, ctx).handler(
      req("/api/auth/sign-in/email-otp", "POST", {
        email,
        otp,
        name: "Synthetic administrator",
      }),
    );
    expect(signed.status).toBe(200);
    cookie = signed.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    const user = await db
      .prepare("SELECT id FROM auth_users WHERE email=?")
      .bind(email)
      .first<{ id: string }>();
    await db
      .prepare(
        "INSERT INTO media_assets(id,object_key,mime_type,byte_size,status,created_by,rights_status) VALUES('community-image','events/community-test.png','image/png',4,'ready',?,'cleared')",
      )
      .bind(user!.id)
      .run();
    await db
      .prepare(
        "INSERT INTO event_media(media_id,width,height,storage,verified_at) VALUES('community-image',1200,800,'private',?)",
      )
      .bind(now)
      .run();
    await env.EVENT_MEDIA.put(
      "events/community-test.png",
      new Uint8Array([1, 2, 3, 4]),
    );
    await env.MEDIA.put(
      "photo-museum/v2/catalog.json",
      JSON.stringify({
        version: "photo-museum/v2",
        count: 2,
        photos: [1, 2].map((n) => ({
          id: `legacy-photo-00${n}`,
          thumbnailPath: `thumbs/legacy-photo-00${n}.webp`,
          fullPath: `full/legacy-photo-00${n}.webp`,
          width: 1200,
          height: 800,
          alt: `旧照片${n}`,
          displayOrder: n,
        })),
      }),
    );
    await env.MEDIA.put(
      "poster-wall/v1/catalog.json",
      JSON.stringify({
        posters: [
          {
            id: "legacy-event.png",
            imagePath: "legacy-event.webp",
            width: 1024,
            height: 1536,
            title: "旧活动",
            publishedAt: "2024-01-01",
            publishedDate: "2024-01-01",
            eventTime: "原始时间未精确到小时",
            initiator: "CMI",
            summary: "原简介",
            articleUrl: "https://example.com/legacy",
            privateObjectKey: "private/never-public.webp",
            sourceLocalPath: "/private/never-public.png",
            series: {
              name: "旧系列",
              issue: null,
              internalNote: "private-note",
            },
            category: "旧分类",
          },
          {
            id: "activity-cmi-natural-food-club-01-friday-kitchen.webp",
            title: "已迁活动副本",
            articleUrl: "https://example.com/duplicate",
          },
        ],
      }),
    );
  }, 60_000);
  afterAll(async () => {
    await mf?.dispose();
  });

  test("照片、栏目、历史活动和归属API均拒绝匿名及跨来源修改", async () => {
    for (const path of [
      "/photos",
      "/series",
      "/archive-events",
      "/event-series",
    ])
      expect(
        (await api(path, "GET", undefined, { cookie: "" })).response.status,
      ).toBe(401);
    expect(
      (
        await api(
          "/series",
          "POST",
          { slug: "cross", name: "不应创建" },
          { origin: "https://example.com" },
        )
      ).body.error.code,
    ).toBe("ORIGIN_REQUIRED");
    expect(
      await db.prepare("SELECT count(*) n FROM community_series").first("n"),
    ).toBe(0);
  });
  test("栏目与照片发布、草稿隔离、版本冲突和下架在公共媒体层生效", async () => {
    const created = await api("/series", "POST", {
      slug: "talk",
      name: "社区分享",
      logoMediaId: "community-image",
    });
    expect(created.response.status).toBe(201);
    series = created.body.series;
    expect(
      (await handleCommunityMedia(req(series.logoUrl!), env))!.status,
    ).toBe(404);
    const createdPhoto = await api("/photos", "POST", {
      mediaId: "community-image",
      alt: "合成照片",
      status: "draft",
      seriesId: series.id,
    });
    expect(createdPhoto.response.status).toBe(201);
    photo = createdPhoto.body.photo;
    expect(await listPhotos(db, true)).toHaveLength(0);
    expect((await handleCommunityMedia(req(photo.url), env))!.status).toBe(404);
    const publicPhoto = await api(
      `/photos/${photo.id}`,
      "PATCH",
      { status: "published" },
      { "if-match": '"v1"' },
    );
    expect(publicPhoto.response.status).toBe(200);
    photo = publicPhoto.body.photo;
    // Hiding a series affects its page/logo, not independently published photos.
    expect(await listPhotos(db, true)).toHaveLength(1);
    const published = await api(
      `/series/${series.id}`,
      "PATCH",
      { status: "published" },
      { "if-match": '"v1"' },
    );
    expect(published.response.status).toBe(200);
    series = published.body.series;
    expect(await listPhotos(db, true)).toHaveLength(1);
    const media = (await handleCommunityMedia(req(photo.url), env))!;
    expect(media.status).toBe(200);
    expect(media.headers.get("cache-control")).toBe("no-store");
    expect(
      (await handleCommunityMedia(req(series.logoUrl!), env))!.status,
    ).toBe(200);
    expect(
      (
        await api(
          `/series/${series.id}`,
          "PATCH",
          { name: "覆盖失败" },
          { "if-match": '"v1"' },
        )
      ).response.status,
    ).toBe(409);
    expect(
      (await api(`/photos/${photo.id}`, "PATCH", { status: "unpublished" }))
        .response.status,
    ).toBe(428);
    const hidden = await api(
      `/photos/${photo.id}`,
      "PATCH",
      { status: "unpublished" },
      { "if-match": '"v2"' },
    );
    expect(hidden.response.status).toBe(200);
    photo = hidden.body.photo;
    expect((await handleCommunityMedia(req(photo.url), env))!.status).toBe(404);
    expect(
      (
        await api(
          `/photos/${photo.id}`,
          "PATCH",
          { alt: "旧版本写入" },
          { "if-match": '"v1"' },
        )
      ).response.status,
    ).toBe(409);
  }, 30000);
  test("照片导入不复制R2、可重复运行且不复活下架或覆盖编辑", async () => {
    expect((await loadMuseumPhotoCatalog(env)).map((p) => p.id)).toEqual([
      "legacy-photo-001",
      "legacy-photo-002",
    ]);
    const first = await api("/photos/import-legacy", "POST", {});
    expect(first.body).toMatchObject({ imported: 2, total: 2 });
    expect(
      (
        await api(
          "/photos/legacy-photo-001",
          "PATCH",
          { status: "unpublished", alt: "管理员已修改" },
          { "if-match": '"v1"' },
        )
      ).response.status,
    ).toBe(200);
    // Simulate an interrupted batched import before the completion marker.
    await db
      .prepare("DELETE FROM community_imports WHERE id='photo-museum/v2'")
      .run();
    expect((await loadMuseumPhotoCatalog(env)).map((p) => p.id)).toEqual([
      "legacy-photo-002",
    ]);
    expect((await api("/photos/import-legacy", "POST", {})).body.imported).toBe(
      0,
    );
    const listing = await listPhotos(db);
    expect(listing.find((p) => p.id === "legacy-photo-001")).toMatchObject({
      alt: "管理员已修改",
      status: "unpublished",
      version: 2,
    });
    expect((await loadMuseumPhotoCatalog(env)).map((p) => p.id)).toEqual([
      "legacy-photo-002",
    ]);
    await api(
      "/photos/legacy-photo-002",
      "PATCH",
      { status: "unpublished" },
      { "if-match": '"v1"' },
    );
    expect(await loadMuseumPhotoCatalog(env)).toHaveLength(0);
    expect((await env.MEDIA.list()).objects).toHaveLength(2);
  });
  test("下架照片保留管理员预览，匿名不能访问管理原图", async () => {
    await env.MEDIA.put(
      "photo-museum/v2/thumbs/legacy-photo-001.webp",
      new Uint8Array([5, 6]),
    );
    await env.MEDIA.put(
      "photo-museum/v2/full/legacy-photo-001.webp",
      new Uint8Array([5, 6, 7]),
    );
    for (const id of [photo.id, "legacy-photo-001"]) {
      const path = `/api/v1/admin/photos/${id}/preview`;
      const response = (await handleCommunityContentApi(req(path), env, ctx))!;
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(
        (await handleCommunityContentApi(
          req(path, "GET", undefined, { cookie: "" }),
          env,
          ctx,
        ))!.status,
      ).toBe(401);
      expect(
        (await handleCommunityContentApi(
          req(path.replace("/preview", "/image")),
          env,
          ctx,
        ))!.status,
      ).toBe(200);
    }
    expect((await handleCommunityMedia(req(photo.url), env))!.status).toBe(404);
    expect(await listPhotos(db, true)).toHaveLength(0);
  });
  test("历史照片换受管公开URL，旧同域路径也遵守发布状态且不新增长期缓存", async () => {
    const published = await api(
      "/photos/legacy-photo-001",
      "PATCH",
      { status: "published" },
      { "if-match": '"v2"' },
    );
    expect(published.response.status).toBe(200);
    const legacy = published.body.photo;
    expect(legacy.url).toBe("/media/community/photos/legacy-photo-001");
    expect(legacy.thumbnailUrl).toBe(`${legacy.url}?thumbnail=1`);
    const full = (await handleCommunityMedia(req(legacy.url), env))!;
    expect(full.status).toBe(200);
    expect(full.headers.get("cache-control")).toBe("no-store");
    expect((await full.arrayBuffer()).byteLength).toBe(3);
    const thumb = (await handleCommunityMedia(req(legacy.thumbnailUrl), env))!;
    expect(thumb.status).toBe(200);
    expect((await thumb.arrayBuffer()).byteLength).toBe(2);
    const oldFull = "/media/photo-museum/v2/full/legacy-photo-001.webp";
    const oldThumb = "/media/photo-museum/v2/thumbs/legacy-photo-001.webp";
    for (const path of [oldFull, oldThumb]) {
      const response = (await publicPhotoAsset(req(path), env))!;
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    await api(
      "/photos/legacy-photo-001",
      "PATCH",
      { status: "unpublished" },
      { "if-match": '"v3"' },
    );
    for (const path of [legacy.url, legacy.thumbnailUrl])
      expect((await handleCommunityMedia(req(path), env))!.status).toBe(404);
    for (const path of [oldFull, oldThumb]) {
      const response = (await publicPhotoAsset(req(path), env))!;
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    // An original URL absent from the management index still works before import.
    await env.MEDIA.put(
      "photo-museum/v2/full/not-indexed.webp",
      new Uint8Array([8]),
    );
    const original = (await publicPhotoAsset(
      req("/media/photo-museum/v2/full/not-indexed.webp"),
      env,
    ))!;
    expect(original.status).toBe(200);
    expect(original.headers.get("cache-control")).toBe("no-store");
  });
  test("活动栏目独立乐观版本，不改现有活动版本或集成合同", async () => {
    const eventId = "cmi-natural-food-club-01-friday-kitchen";
    const before = await db
      .prepare("SELECT version FROM event_details WHERE content_id=?")
      .bind(eventId)
      .first("version");
    const assigned = await api(
      `/event-series/${eventId}`,
      "PATCH",
      { seriesId: series.id },
      { "if-match": '"v0"' },
    );
    expect(assigned.body.membership).toMatchObject({
      eventId,
      seriesId: series.id,
      version: 1,
    });
    expect(
      (
        await api(
          `/event-series/${eventId}`,
          "PATCH",
          { seriesId: null },
          { "if-match": '"v0"' },
        )
      ).response.status,
    ).toBe(409);
    expect(
      await db
        .prepare("SELECT version FROM event_details WHERE content_id=?")
        .bind(eventId)
        .first("version"),
    ).toBe(before);
  });
  test("历史活动覆盖保留原时间精度，公开去重并遵守下架状态", async () => {
    expect((await listArchiveEvents(env)).map((e) => e.id)).toEqual([
      "legacy-event.png",
    ]);
    expect(JSON.stringify(await listArchiveEvents(env, true))).not.toMatch(
      /privateObjectKey|sourceLocalPath|internalNote|never-public|private-note/,
    );
    const saved = await api(
      "/archive-events/legacy-event.png",
      "PATCH",
      { title: "编辑后的旧活动", seriesId: series.id },
      { "if-match": '"v0"' },
    );
    expect(saved.body.event).toMatchObject({
      version: 1,
      eventTime: "原始时间未精确到小时",
    });
    expect((await listArchiveEvents(env, true))[0]).toMatchObject({
      title: "编辑后的旧活动",
      seriesId: series.id,
    });
    const publicArchive = (await loadPublicPosterCatalog(env)).posters;
    expect(publicArchive).toHaveLength(1);
    expect(publicArchive[0]).toMatchObject({ title: "编辑后的旧活动" });
    for (const projection of [publicArchive, await listSeriesArchiveEvents(env, series.id)]) {
      expect(projection).toHaveLength(1);
      expect(Object.keys(projection[0]).sort()).toEqual([
        "id", "imagePath", "width", "height", "title", "publishedAt",
        "publishedDate", "eventTime", "initiator", "summary", "articleUrl",
        "category", "series",
      ].sort());
    }
    expect(
      (
        await api(
          "/archive-events/legacy-event.png",
          "PATCH",
          { status: "unpublished" },
          { "if-match": '"v0"' },
        )
      ).response.status,
    ).toBe(409);
    expect(
      (
        await api(
          "/archive-events/legacy-event.png",
          "PATCH",
          { status: "unpublished" },
          { "if-match": '"v1"' },
        )
      ).response.status,
    ).toBe(200);
    expect(await listArchiveEvents(env, true)).toHaveLength(0);
    expect((await loadPublicPosterCatalog(env)).posters).toHaveLength(0);
  });
  test("图库密钥隔离、媒体与说明原子提交、完整分页与撤销", async () => {
    const root = "/api/v1/integrations/photo-tool/photos";
    const all = [
      "photos:read",
      "photos:write",
      "photos:publish",
      "photos:unpublish",
    ];
    const issue = async (permissions: string[], type = "photos") => {
      const response = await handleApiKeys(
        req("/api/v1/admin/api-keys", "POST", {
          name: "图像工具测试",
          source: "photo-tool",
          permissions,
          scope: { type },
        }),
        env,
        ctx,
      );
      expect(response.status).toBe(201);
      return (await response.json()) as { token: string; key: { id: string } };
    };
    await expect(issue(["events:read"])).rejects.toMatchObject({ status: 400 });
    await expect(issue(["photos:read"], "source")).rejects.toMatchObject({
      status: 400,
    });
    const admin = await issue(all);
    const reader = await issue(["photos:read"]);
    const editor = await issue(["photos:read", "photos:write"]);
    const event = await issue(["events:read", "media:write"], "source");
    const send = async (
      path = root,
      key = admin,
      method = "GET",
      body?: FormData | object,
      headers: Record<string, string> = {},
    ) => {
      const form = body instanceof FormData;
      const request = new Request("https://example.com" + path, {
        method,
        headers: {
          authorization: "Bearer " + key.token,
          ...(form ? {} : { "content-type": "application/json" }),
          ...headers,
        },
        body: form ? body : body ? JSON.stringify(body) : undefined,
      });
      const response = await handleCommunityContentApi(request, env, ctx);
      if (!response) throw Error("photo endpoint not routed");
      return response;
    };
    const main = await sharp({
      create: { width: 960, height: 640, channels: 3, background: "#1c7764" },
    })
      .webp()
      .toBuffer();
    const thumb = await sharp(main).resize(480).webp().toBuffer();
    const payload = (metadata: object, bytes = main) => {
      const form = new FormData();
      form.set(
        "file",
        new Blob([new Uint8Array(bytes)], { type: "image/webp" }),
        "test.webp",
      );
      form.set(
        "thumbnail",
        new Blob([new Uint8Array(thumb)], { type: "image/webp" }),
        "thumb.webp",
      );
      form.set("metadata", JSON.stringify(metadata));
      return form;
    };
    const originKey = { "Idempotency-Key": "gallery-first" };
    const create = (key = admin, alt = "图库测试") =>
      send(root, key, "POST", payload({ alt, status: "published" }), originKey);
    expect((await send(root, event)).status).toBe(403);
    expect(
      (await send(root.replace("photo-tool", "another-tool"))).status,
    ).toBe(403);
    expect((await create(reader)).status).toBe(403);
    expect((await create(editor)).status).toBe(403);
    expect(
      (
        await send(root, admin, "POST", {
          mediaId: "community-image",
          alt: "复用",
        })
      ).status,
    ).toBe(415);
    expect(
      (
        await send(
          root,
          admin,
          "POST",
          payload({ alt: "坏图" }, Buffer.from("fake")),
          originKey,
        )
      ).status,
    ).toBe(422);
    expect(
      (
        await send(
          root,
          admin,
          "POST",
          payload({ alt: "超限" }, Buffer.alloc(1_000_001)),
          originKey,
        )
      ).status,
    ).toBe(413);
    const multi = payload({ alt: "多图" });
    multi.append("file", multi.get("file")!);
    expect((await send(root, admin, "POST", multi, originKey)).status).toBe(
      400,
    );
    const before = (await env.EVENT_MEDIA.list()).objects.length;
    const created = await create();
    expect(created.status).toBe(201);
    const result = (await created.json()) as { photo: CommunityPhoto };
    const { id, url, thumbnailUrl } = result.photo;
    expect(result.photo).toMatchObject({
      width: 960,
      height: 640,
      alt: "图库测试",
      version: 1,
      status: "published",
    });
    expect(result.photo).not.toHaveProperty("mediaId");
    expect(result.photo).not.toHaveProperty("legacyFullPath");
    expect(await (await create()).json()).toEqual(result);
    expect((await create(admin, "冲突")).status).toBe(409);
    expect((await env.EVENT_MEDIA.list()).objects.length).toBe(before + 2);
    const detail = root + "/" + id;
    expect((await send(detail, reader)).headers.get("etag")).toBe('"v1"');
    const publicPath = "/media/community/photos/" + id;
    const publicThumb = publicPath + "?thumbnail=1";
    expect(
      Buffer.from(
        await (await handleCommunityMedia(
          req(publicThumb),
          env,
        ))!.arrayBuffer(),
      ),
    ).toEqual(thumb);
    expect(Buffer.from(await (await send(url, reader)).arrayBuffer())).toEqual(
      main,
    );
    expect(
      Buffer.from(await (await send(thumbnailUrl, reader)).arrayBuffer()),
    ).toEqual(thumb);
    expect((await send(url, reader, "HEAD")).status).toBe(200);
    const firstVersion = { "If-Match": '"v1"' };
    expect((await send(detail, admin, "PATCH", { alt: "过期" })).status).toBe(
      428,
    );
    expect(
      (await send(detail, editor, "PATCH", { alt: "越权" }, firstVersion))
        .status,
    ).toBe(403);
    expect(
      (await send(detail, editor, "PATCH", { status: "draft" }, firstVersion))
        .status,
    ).toBe(403);
    expect(
      (await send(detail, admin, "PATCH", { status: "draft" }, firstVersion))
        .status,
    ).toBe(200);
    expect(
      (await send(detail, admin, "PATCH", { alt: "旧版本" }, firstVersion))
        .status,
    ).toBe(409);
    for (const path of [publicPath, publicThumb])
      expect((await handleCommunityMedia(req(path), env))!.status).toBe(404);
    expect((await send(thumbnailUrl, reader)).status).toBe(200);
    expect(
      (
        await send(
          detail,
          editor,
          "PATCH",
          payload(
            { alt: "已替换" },
            await sharp(main).resize(720).webp().toBuffer(),
          ),
          {
            "If-Match": '"v2"',
            "Idempotency-Key": "gallery-second",
          },
        )
      ).status,
    ).toBe(200);
    expect(await (await send(detail, reader)).json()).toMatchObject({
      photo: { version: 3, status: "draft", width: 720, alt: "已替换" },
    });
    let cursor: string | null = null;
    const received: string[] = [];
    do {
      const page = (await (
        await send(root + "?limit=1&after=" + (cursor ?? ""), reader)
      ).json()) as { photos: CommunityPhoto[]; nextCursor: string | null };
      received.push(...page.photos.map((item) => item.id));
      cursor = page.nextCursor;
    } while (cursor && received.length < 20);
    expect(received).toEqual(
      (await listPhotos(db)).map((item) => item.id).sort(),
    );
    expect((await send(root + "?limit=101")).status).toBe(400);
    const old = root + "/legacy-photo-001";
    const previous = (await (await send(old)).json()) as {
      photo: CommunityPhoto;
    };
    const replace = await send(
      old,
      admin,
      "PATCH",
      payload({ alt: "新版本", status: "published" }),
      {
        "If-Match": '"v' + previous.photo.version + '"',
        "Idempotency-Key": "legacy-replace",
      },
    );
    expect(replace.status).toBe(200);
    for (const variant of ["full", "thumbs"]) {
      expect(
        (await publicPhotoAsset(
          req("/media/photo-museum/v2/" + variant + "/legacy-photo-001.webp"),
          env,
        ))!.status,
      ).toBe(404);
    }
    await handleApiKeys(
      req("/api/v1/admin/api-keys/" + admin.key.id + "/revoke", "POST", {}),
      env,
      ctx,
      admin.key.id,
    );
    expect((await create()).status).toBe(401);
    expect((await send(url)).status).toBe(401);
  }, 30000);
  test("后台上传与外部客户端共用图库，支持双向修改和版本保护", async () => {
    const dir = await mkdtemp(join(tmpdir(), "cmi-gallery-"));
    try {
      const file = join(dir, "camera.jpg");
      await sharp({
        create: {
          width: 1200,
          height: 800,
          channels: 3,
          background: "#1c7764",
        },
      })
        .jpeg()
        .toFile(file);
      const origin = "http://localhost:5173";
      const response = await handleCommunityContentApi(
        new Request(origin + "/api/v1/admin/photos", {
          method: "POST",
          headers: { cookie, origin, "Idempotency-Key": "admin-photo-upload" },
          body: await prepareFiles(file, { alt: "后台草稿" }),
        }),
        env,
        ctx,
      );
      expect(response?.status).toBe(201);
      const { photo } = (await response!.json()) as { photo: CommunityPhoto };
      expect(photo.status).toBe("draft");
      const source = "desktop-test";
      const issued = await handleApiKeys(
        req("/api/v1/admin/api-keys", "POST", {
          name: "本地图库工具",
          source,
          scope: { type: "photos" },
          permissions: ["photos:read", "photos:write", "photos:publish"],
        }),
        env,
        ctx,
      );
      const { token } = (await issued.json()) as { token: string };
      const client = photoClient({
        origin,
        source,
        token,
        transport: async (url, init) => {
          const res = await handleCommunityContentApi(
            new Request(url, init),
            env,
            ctx,
          );
          if (!res) throw Error("missing photo route");
          return res;
        },
      });
      const ids = [];
      for await (const row of client.list()) ids.push(row.id);
      expect(ids).toContain(photo.id);
      expect(await client.get(photo.id)).toMatchObject({
        photo: { alt: photo.alt, version: 1 },
      });
      for (const preview of [false, true]) {
        const image = await client.image(photo.id, preview);
        const info = await sharp(await image.arrayBuffer()).metadata();
        expect(info.width).toBe(preview ? 480 : 1200);
      }
      const edit = {
        id: photo.id,
        version: 1,
        metadata: { status: "published", alt: "已在外部编辑" },
      };
      expect(await client.save(edit)).toMatchObject({
        photo: { version: 2, status: "published" },
      });
      await expect(client.save(edit)).rejects.toThrow("409");
      const readBack = await api("/photos/" + photo.id);
      expect(readBack.body.photo).toMatchObject({
        alt: "已在外部编辑",
        status: "published",
      });
      const upload = {
        file,
        key: "desktop-upload",
        metadata: { alt: "外部上传", status: "published" },
      };
      const created = await client.save(upload);
      expect(await client.save(upload)).toEqual(created);
      expect(
        (await api("/photos/" + created.photo.id)).body.photo,
      ).toMatchObject({ alt: "外部上传", status: "published" });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 30000);
  test("已撤销管理员的陈旧actor无法在D1事务中写入", async () => {
    const actor = await requireEventAdmin(
      req("/api/v1/admin/series"),
      env,
      ctx,
    );
    await db
      .prepare("DELETE FROM user_roles WHERE user_id=? AND role='admin'")
      .bind(actor.userId)
      .run();
    await expect(
      saveSeries(db, actor, { slug: "revoked", name: "禁止写入" }),
    ).rejects.toMatchObject({ code: "ADMIN_SESSION_CHANGED" });
    expect(
      await db
        .prepare("SELECT count(*) n FROM community_series WHERE slug='revoked'")
        .first("n"),
    ).toBe(0);
    expect(
      await db
        .prepare("SELECT count(*) n FROM community_write_assertions")
        .first("n"),
    ).toBe(0);
  });
});
