#!/usr/bin/env node
// Node 24. Import photoClient() in an editor plug-in or run this as a CLI.
// Only local files go to Sharp. The token never goes into URLs or browser state.
import { readFile, stat } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import {
  PHOTO_LIMIT,
  checkSource,
  fitPhoto,
  runQueue,
} from "../app/modules/community-content/photo-processing.ts";

export async function prepareFiles(path, metadata) {
  const info = await stat(path);
  if (!info.isFile()) throw new Error("请选择本地照片文件。");
  checkSource(info.size);
  const bytes = await readFile(path);
  const source = sharp(bytes, { failOn: "error" });
  const meta = await source.metadata();
  checkSource(bytes.length, "image/" + meta.format);
  const size = meta.autoOrient ?? meta;
  async function encode({ width, height }, quality) {
    const buf = await source
      .clone()
      .autoOrient()
      .resize(width, height, { fit: "fill" })
      .webp({ quality })
      .toBuffer();
    return new Blob([buf], { type: "image/webp" });
  }
  const thumb = await fitPhoto(size, encode, true);
  const photo = await fitPhoto(size, encode);
  const body = new FormData();
  body.set("file", photo.blob, "photo.webp");
  body.set("thumbnail", thumb.blob, "preview.webp");
  body.set("metadata", JSON.stringify(metadata));
  return body;
}

export function photoClient({ origin, source, token, transport = fetch }) {
  const host = new URL(origin);
  if (
    host.protocol !== "https:" &&
    !(
      host.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(host.hostname)
    )
  )
    throw new Error("请使用 HTTPS。");
  if (!token || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(source ?? ""))
    throw new Error("请检查图库密钥与来源。");
  const base = host.origin + "/api/v1/integrations/" + source + "/photos";
  const single = (id) => {
    if (!/^[a-zA-Z0-9_-]{1,160}$/.test(id ?? ""))
      throw new Error("照片 ID 不正确。");
    return "/" + id;
  };
  async function send(path, init = {}, binary = false) {
    const headers = new Headers(init.headers);
    headers.set("Authorization", "Bearer " + token);
    const res = await transport(base + path, {
      ...init,
      headers,
      redirect: "error",
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(
        res.status + " " + (data.error?.message ?? "照片请求失败"),
      );
    }
    return binary ? res.blob() : res.json();
  }
  return {
    async *list() {
      let after = "";
      do {
        const page = await send(
          "?limit=100&after=" + encodeURIComponent(after),
        );
        yield* page.photos;
        after = page.nextCursor;
      } while (after);
    },
    get: (id) => send(single(id)),
    image: (id, preview = false) =>
      send(single(id) + (preview ? "/preview" : "/image"), {}, true),
    /**
     * Supply a stable key for retryable file uploads. Updates also require the version read from the gallery.
     * @param {{file?: string, metadata?: Record<string, unknown>, id?: string, version?: number, key?: string}} entry
     */
    async save({ file, metadata = {}, id, version, key = randomUUID() }) {
      const headers = new Headers();
      if (id) {
        if (!Number.isSafeInteger(version) || version < 1)
          throw new Error("修改时请提供读取到的版本号。");
        headers.set("If-Match", '"v' + version + '"');
      } else if (!file) throw new Error("新建照片需要文件。");
      if (file) headers.set("Idempotency-Key", key);
      else headers.set("Content-Type", "application/json");
      const body = file
        ? await prepareFiles(file, metadata)
        : JSON.stringify(metadata);
      return send(id ? single(id) : "", {
        method: id ? "PATCH" : "POST",
        headers,
        body,
      });
    },
  };
}

async function main() {
  const [action, path] = process.argv.slice(2);
  const client = photoClient({
    origin: process.env.CMI_ORIGIN,
    source: process.env.CMI_SOURCE,
    token: process.env.CMI_PHOTO_TOKEN,
  });
  if (action === "list") {
    for await (const row of client.list()) console.log(JSON.stringify(row));
  } else if (action === "save") {
    const items = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(items) || items.length < 1 || items.length > PHOTO_LIMIT)
      throw new Error("一次请提交 1 至 50 项。");
    if (
      items.some((item) => item.file && !/^[\w-]{8,128}$/.test(item.key ?? ""))
    )
      throw new Error("请为每项文件提供独立、稳定的 key。");
    if (
      new Set(items.filter((i) => i.file).map((i) => i.key)).size !==
      items.filter((i) => i.file).length
    )
      throw new Error("同批文件的 key 不能重复。");
    await runQueue(
      items.map((item, index) => ({ item, index })),
      2,
      async ({ item, index }) => {
        try {
          console.log(JSON.stringify({ index, ...(await client.save(item)) }));
        } catch (e) {
          process.exitCode = 1;
          console.error(JSON.stringify({ index, error: e.message }));
        }
      },
    );
  } else throw new Error("使用 list 或 save manifest.json。");
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
