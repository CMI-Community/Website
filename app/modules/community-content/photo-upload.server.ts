import { inspectImage } from "../../../workers/event-media";
import { HttpError } from "../../../workers/lib/http";
import {
  sha256,
  type EventAdmin,
  type IntegrationKey,
} from "../../../workers/integration-auth";
import { PHOTO_BYTES, PREVIEW_BYTES, PREVIEW_EDGE } from "./photo-processing";
import type { CommunityPhoto } from "./content-schema";

export type PhotoActor = EventAdmin | IntegrationKey;

// Reject unbounded or multi-file bodies before form parsing, including chunked requests.
async function readForm(request: Request) {
  const limit = PHOTO_BYTES + PREVIEW_BYTES + 16_384;
  const tooLarge = () =>
    new HttpError(
      413,
      "PHOTO_TOO_LARGE",
      "请先将图片压缩至 1 MB 以内，每次提交一张及其缩略图。",
    );
  if (Number(request.headers.get("content-length")) > limit) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "INVALID_UPLOAD", "缺少图片。");
  const bytes = new Uint8Array(limit);
  let offset = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (offset + value.byteLength > limit) {
      await reader.cancel();
      throw tooLarge();
    }
    bytes.set(value, offset);
    offset += value.byteLength;
  }
  const form = await new Response(bytes.subarray(0, offset), {
    headers: { "content-type": request.headers.get("content-type") ?? "" },
  })
    .formData()
    .catch(() => {
      throw new HttpError(400, "INVALID_UPLOAD", "无法读取照片表单。");
    });
  const fields = ["file", "thumbnail", "metadata"];
  let count = 0;
  form.forEach(() => {
    count++;
  });
  if (
    fields.some((field) => form.getAll(field).length !== 1) ||
    count !== fields.length
  )
    throw new HttpError(
      400,
      "INVALID_UPLOAD",
      "请提交一张主图、一张缩略图和照片信息。",
    );
  return form;
}

async function variant(file: FormDataEntryValue | null, thumb: boolean) {
  if (!(file instanceof File) || !file.size)
    throw new HttpError(422, "INVALID_IMAGE", "图片为空或缺失。");
  if (file.size > (thumb ? PREVIEW_BYTES : PHOTO_BYTES))
    throw new HttpError(
      413,
      "PHOTO_TOO_LARGE",
      thumb ? "缩略图应在 200 KB 以内。" : "压缩结果应在 1 MB 以内。",
    );
  const bytes = await file.arrayBuffer();
  const info = inspectImage(bytes);
  if (file.type && info.mimeType !== file.type)
    throw new HttpError(422, "MIME_MISMATCH", "图片类型与文件内容不符。");
  if (thumb && Math.max(info.width, info.height) > PREVIEW_EDGE)
    throw new HttpError(
      422,
      "INVALID_THUMBNAIL",
      "缩略图长边不得超过 480 像素。",
    );
  const id = crypto.randomUUID();
  return {
    ...info,
    bytes,
    id,
    checksum: await sha256(bytes),
    objectKey: "photos/" + id + "." + info.extension,
  };
}

export async function readPhotoUpload(
  request: Request,
  actor: PhotoActor,
  bucket: R2Bucket,
) {
  const token = request.headers.get("idempotency-key");
  if (!token || !/^[\w-]{8,128}$/.test(token))
    throw new HttpError(
      400,
      "IDEMPOTENCY_REQUIRED",
      "上传需提供 Idempotency-Key。",
    );
  const form = await readForm(request);
  const metadata = form.get("metadata");
  if (typeof metadata !== "string" || metadata.length > 8192)
    throw new HttpError(400, "INVALID_METADATA", "请检查照片信息。");
  let raw: unknown;
  try {
    raw = JSON.parse(metadata);
  } catch {
    throw new HttpError(400, "INVALID_JSON", "照片信息必须为 JSON。");
  }
  const full = await variant(form.get("file"), false);
  const thumb = await variant(form.get("thumbnail"), true);
  const ratioError = Math.abs(
    full.width * thumb.height - full.height * thumb.width,
  );
  if (ratioError > full.width + full.height + thumb.width + thumb.height)
    throw new HttpError(422, "INVALID_THUMBNAIL", "缩略图与主图的比例不符。");
  const hash = await sha256(
    JSON.stringify([
      request.method,
      new URL(request.url).pathname,
      request.headers.get("if-match"),
      full.checksum,
      thumb.checksum,
      raw,
    ]),
  );
  const owner =
    "id" in actor ? "photos:key:" + actor.id : "photos:admin:" + actor.userId;
  return { full, thumb, raw, owner, token, hash, bucket };
}
export type PhotoUpload = Awaited<ReturnType<typeof readPhotoUpload>>;

export async function replayPhoto(db: D1Database, upload: PhotoUpload) {
  const saved = await db
    .prepare(
      "SELECT request_hash,response_json FROM integration_requests WHERE key_id=? AND idempotency_key=? AND expires_at>?",
    )
    .bind(upload.owner, upload.token, new Date().toISOString())
    .first<{ request_hash: string; response_json: string }>();
  if (!saved) return null;
  if (saved.request_hash !== upload.hash)
    throw new HttpError(
      409,
      "IDEMPOTENCY_CONFLICT",
      "同一上传标识对应的文件或资料已变更。",
    );
  return JSON.parse(saved.response_json) as CommunityPhoto;
}

export function photoFileStatements(
  db: D1Database,
  upload: PhotoUpload,
  userId: string,
  photo: CommunityPhoto,
) {
  const now = photo.updatedAt;
  // No event source/key ownership. A same-source event integration cannot attach a private photo.
  return [
    ...[upload.full, upload.thumb].flatMap((f) => [
      db
        .prepare(
          `INSERT INTO media_assets(id,object_key,mime_type,byte_size,status,created_by,checksum_sha256,source_system,rights_status)
        VALUES(?,?,?,?,'ready',?,?,'photo-admin','cleared')`,
        )
        .bind(
          f.id,
          f.objectKey,
          f.mimeType,
          f.bytes.byteLength,
          userId,
          f.checksum,
        ),
      db
        .prepare(
          "INSERT INTO event_media(media_id,width,height,storage,verified_at) VALUES(?,?,?,'private',?)",
        )
        .bind(f.id, f.width, f.height, now),
    ]),
    db
      .prepare(
        "DELETE FROM integration_requests WHERE key_id=? AND idempotency_key=? AND expires_at<=?",
      )
      .bind(upload.owner, upload.token, now),
    db
      .prepare(
        `INSERT INTO integration_requests(key_id,idempotency_key,request_hash,status_code,response_json,expires_at,created_at)
      VALUES(?,?,?,?,?,?,?)`,
      )
      .bind(
        upload.owner,
        upload.token,
        upload.hash,
        photo.version === 1 ? 201 : 200,
        JSON.stringify(photo),
        new Date(Date.now() + 7 * 86_400_000).toISOString(),
        now,
      ),
  ];
}

export async function commitPhotoFiles(
  db: D1Database,
  upload: PhotoUpload,
  commit: () => Promise<CommunityPhoto>,
) {
  const files = [upload.full, upload.thumb];
  try {
    for (const f of files) {
      await upload.bucket.put(f.objectKey, f.bytes, {
        httpMetadata: { contentType: f.mimeType },
        customMetadata: { sha256: f.checksum },
      });
    }
    return await commit();
  } catch (error) {
    // Never delete after an ambiguous commit. Only clean up this request's fresh UUIDs.
    const indexed = await db
      .prepare("SELECT 1 FROM media_assets WHERE id IN (?,?)")
      .bind(upload.full.id, upload.thumb.id)
      .first();
    if (!indexed) await upload.bucket.delete(files.map((f) => f.objectKey));
    const saved = await replayPhoto(db, upload);
    if (saved) return saved;
    throw error;
  }
}
