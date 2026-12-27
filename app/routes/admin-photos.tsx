import {privateClips} from "../modules/capture/library.server";
import {PhotoReview,usePhotoReview} from "../modules/capture/PhotoReview";
import { useEffect, useRef, useState } from "react";
import type { Route } from "./+types/admin-photos";
import { cloudflareContext } from "../shared/cloudflare-context";
import {
  requireAdminPage,
  privateHeaders,
} from "../modules/activities/admin.server";
import { AdminShell } from "../modules/activities/AdminShell";
import { adminApi, errorMessage } from "../modules/activities/admin-client";
import { listEvents } from "../modules/activities/event-repository.server";
import {
  getEventSeriesMemberships,
  listPhotos,
  listSeries,
} from "../modules/community-content/content-repository.server";
import type { CommunityPhoto } from "../modules/community-content/content-schema";
import {
  adminPhotoPreview,
  contentStatusLabels,
  matchesContentQuery,
} from "../modules/community-content/content-client";
import { usePhotoEditor } from "../modules/community-content/use-photo-editor";
import { formatBytes } from "../modules/community-content/photo-client";
import {
  PHOTO_LIMIT,
  PHOTO_TYPES,
} from "../modules/community-content/photo-processing";
import "../modules/community-content/content.css";
import "../modules/community-content/photo-editor.css";

export const headers = privateHeaders;
export function meta() {
  return [{ title: "照片管理｜CMI Community" }];
}
export async function loader({ request, context }: Route.LoaderArgs) {
  const { env, ctx } = context.get(cloudflareContext);
  const actor=await requireAdminPage(request, env, ctx);
  const [photos, series, events, memberships, clips] = await Promise.all([
    listPhotos(env.DB),
    listSeries(env.DB),
    listEvents(env.DB),
    getEventSeriesMemberships(env.DB),
    privateClips(env,actor.userId),
  ]);
  return { photos, series, events, memberships, clips, environment: env.APP_ENV };
}

function Preview({ blob, alt }: { blob: Blob; alt: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return <img ref={ref} alt={alt} />;
}
const stages = {
  queued: "等待处理",
  processing: "压缩中",
  ready: "待保存",
  invalid: "处理失败",
  saving: "保存中",
  saved: "已保存",
  failed: "未保存",
};
export default function AdminPhotos({ loaderData }: Route.ComponentProps) {
  const [photos, setPhotos] = useState(loaderData.photos);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [seriesFilter, setSeriesFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const review=usePhotoReview(loaderData.clips);
  const editor = usePhotoEditor((result,file) => {
    review.saved(file,result.id);
    setPhotos((current) =>
      [result, ...current.filter((p) => p.id !== result.id)].sort(
        (a, b) =>
          a.sortOrder - b.sortOrder ||
          b.createdAt.localeCompare(a.createdAt) ||
          a.id.localeCompare(b.id),
      ),
    );
  });
  const locked = busy || editor.busy;
  const total = editor.items.length;
  const previews = editor.items.filter(
    (i) => !i.file || i.preview || i.stage === "invalid",
  ).length;
  const prepared = editor.items.filter(
    (i) => i.stage !== "processing" && i.stage !== "queued",
  ).length;
  const failed = editor.items.filter(
    (i) => i.stage === "invalid" || i.stage === "failed",
  ).length;
  const publish = editor.pending.filter(
    (i) => i.fields.status === "published",
  ).length;
  const hide = editor.pending.filter(
    (i) => i.photo?.status === "published" && i.fields.status !== "published",
  ).length;
  const seriesName = (id: string | null) =>
    loaderData.series.find((item) => item.id === id)?.name ?? "未归属栏目";
  const eventName = (id: string | null) =>
    loaderData.events.find((item) => item.id === id)?.title ?? "";
  const visible = photos.filter(
    (photo) =>
      (status === "all" || photo.status === status) &&
      (seriesFilter === "all" ||
        (seriesFilter === "none"
          ? !photo.seriesId
          : photo.seriesId === seriesFilter)) &&
      matchesContentQuery(query, [
        photo.alt,
        photo.id,
        seriesName(photo.seriesId),
        eventName(photo.eventId),
      ]),
  );
  async function importLegacy() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await adminApi<{ imported: number; total: number }>(
        "/api/v1/admin/photos/import-legacy",
        { method: "POST", body: "{}" },
      );
      const refreshed = await adminApi<{ photos: CommunityPhoto[] }>(
        "/api/v1/admin/photos",
      );
      setPhotos(refreshed.photos);
      setMessage(
        `已导入 ${result.imported} 张历史照片；目录共有 ${result.total} 张。`,
      );
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminShell title="照片管理" environment={loaderData.environment}>
      <div className="event-admin__toolbar">
        <p>
          选择照片可批量编辑。<a href="/admin/api-keys">连接外部工具</a>
        </p>
        <button
          className="event-admin__primary"
          type="button"
          disabled={locked}
          onClick={editor.open}
        >
          上传新照片 ＋
        </button>
      </div>
      <PhotoReview review={review} locked={locked||editor.items.length>=PHOTO_LIMIT} files={editor.items.flatMap(i=>i.file?[i.file]:[])} add={editor.addFiles}/>
      {editor.opened && (
        <section
          id="photo-editor"
          className="photo-editor"
          aria-label="照片编辑区"
        >
          <div className="content-editor__heading">
            <h2>
              照片编辑区{" "}
              <span>
                {total} / {PHOTO_LIMIT}
              </span>
            </h2>
            <div className="photo-controls">
              {total > 0 && (
                <button type="button" disabled={locked} onClick={editor.clear}>
                  清空编辑区
                </button>
              )}
              <button type="button" onClick={editor.collapse}>
                收起编辑
              </button>
            </div>
          </div>
          <label
            className="photo-picker"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (!locked) editor.addFiles(Array.from(e.dataTransfer.files));
            }}
          >
            <span>{total ? "继续添加照片" : "选择照片或拖放到这里"}</span>
            <input
              aria-label="选择照片 *"
              aria-describedby="photo-upload-help"
              type="file"
              multiple
              disabled={locked || total >= PHOTO_LIMIT}
              accept={PHOTO_TYPES.join(",")}
              onChange={(event) => {
                editor.addFiles(Array.from(event.currentTarget.files ?? []));
                event.currentTarget.value = "";
              }}
            />
            <small id="photo-upload-help">
              JPG、PNG 或 WebP，单张最多 30 MB。选图即生成预览，保存时上传 1 MB
              以内的副本。
            </small>
          </label>
          {editor.error && (
            <p role="alert" className="event-admin__error">
              {editor.error}
            </p>
          )}
          {total > 0 && (
            <div className="photo-progress">
              <div role="status">
                {editor.busy
                  ? "正在保存 · 已处理 " + editor.completed + " 张"
                  : editor.processing
                    ? previews < total
                      ? "正在生成预览 · " + previews + " / " + total
                      : "正在压缩 · " + prepared + " / " + total
                    : editor.message ||
                      "待保存 " +
                        editor.pending.length +
                        " 张" +
                        (failed ? " · 请检查 " + failed + " 张" : "")}
              </div>
              {total > 1 && (
                <div className="photo-controls">
                  <select
                    aria-label="批量设置状态"
                    disabled={locked}
                    value=""
                    onChange={(e) => {
                      if (e.target.value)
                        for (const item of editor.items)
                          editor.edit(item, {
                            status: e.target.value as CommunityPhoto["status"],
                          });
                    }}
                  >
                    <option value="">统一设置状态</option>
                    <option value="draft">全部改为草稿</option>
                    <option value="published">全部设为发布</option>
                    <option value="unpublished">全部设为下架</option>
                  </select>
                  <button
                    className="event-admin__primary"
                    type="button"
                    disabled={
                      locked || editor.processing || !editor.pending.length
                    }
                    onClick={() => void editor.save(editor.pending)}
                  >
                    批量保存 {editor.pending.length} 张
                  </button>
                </div>
              )}
              {total > 1 && (publish > 0 || hide > 0) && (
                <small>
                  本次将公开或更新 {publish} 张，撤下 {hide} 张。
                </small>
              )}
            </div>
          )}
          <div className="photo-batch">
            {editor.items.map((item, index) => {
              const form = item.fields;
              const prepared = item.ready;
              return (
                <form
                  id={item.key}
                  className="photo-entry"
                  key={item.key}
                  aria-label={"编辑第 " + (index + 1) + " 张照片"}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void editor.save([item]);
                  }}
                >
                  <div className="photo-entry__heading">
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <strong title={item.file?.name ?? form.alt}>
                      {item.file?.name ?? form.alt}
                    </strong>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => editor.remove(item.key)}
                    >
                      移出
                    </button>
                  </div>
                  <div className="photo-entry__preview">
                    {item.preview ? (
                      <Preview
                        blob={item.preview}
                        alt={form.alt || "待保存照片预览"}
                      />
                    ) : item.photo && !item.file ? (
                      <img src={adminPhotoPreview(item.photo)} alt={form.alt} />
                    ) : (
                      <span>{stages[item.stage]}</span>
                    )}
                  </div>
                  <fieldset disabled={locked}>
                    <div className="photo-entry__meta">
                      <span className="event-admin__badge">
                        {stages[item.stage]}
                      </span>
                      <small>
                        {prepared && item.file ? (
                          <>
                            {prepared.original.width} ×{" "}
                            {prepared.original.height} ·{" "}
                            {formatBytes(item.file.size)} → {prepared.width} ×{" "}
                            {prepared.height} ·{" "}
                            {formatBytes(prepared.blob.size)}
                          </>
                        ) : item.file ? (
                          formatBytes(item.file.size)
                        ) : item.photo ? (
                          item.photo.width + " × " + item.photo.height
                        ) : (
                          ""
                        )}
                      </small>
                      <label className="photo-replace">
                        换图
                        <input
                          type="file"
                          aria-label={"更换第 " + (index + 1) + " 张图片"}
                          accept={PHOTO_TYPES.join(",")}
                          onChange={(e) => {
                            editor.addFiles(
                              Array.from(e.currentTarget.files ?? []),
                              item,
                            );
                            e.currentTarget.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <label>
                      照片说明 *
                      <textarea
                        aria-label="照片说明 *"
                        rows={2}
                        placeholder="用一句话介绍这张照片"
                        required
                        maxLength={300}
                        value={form.alt}
                        onChange={(event) =>
                          editor.edit(item, { alt: event.target.value })
                        }
                      />
                    </label>
                    <div className="event-admin__columns">
                      <label>
                        关联活动
                        <select
                          aria-label="关联活动"
                          value={form.eventId ?? ""}
                          onChange={(event) => {
                            const id = event.target.value || null;
                            editor.edit(item, {
                              eventId: id,
                              seriesId: id
                                ? (loaderData.memberships.find(
                                    (item) => item.eventId === id,
                                  )?.seriesId ?? null)
                                : form.seriesId,
                            });
                          }}
                        >
                          <option value="">不关联具体活动</option>
                          {loaderData.events.map((item) => (
                            <option value={item.id} key={item.id}>
                              {item.eventDate} · {item.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        所属栏目
                        <select
                          aria-label="所属栏目"
                          value={form.seriesId ?? ""}
                          onChange={(event) =>
                            editor.edit(item, {
                              seriesId: event.target.value || null,
                            })
                          }
                        >
                          <option value="">未归属栏目</option>
                          {loaderData.series.map((item) => (
                            <option value={item.id} key={item.id}>
                              {item.name}
                              {item.status !== "published"
                                ? `（${contentStatusLabels[item.status]}）`
                                : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="event-admin__columns">
                      <label>
                        发布状态
                        <select
                          aria-label="发布状态"
                          value={form.status}
                          onChange={(event) =>
                            editor.edit(item, {
                              status: event.target
                                .value as CommunityPhoto["status"],
                            })
                          }
                        >
                          {Object.entries(contentStatusLabels).map(
                            ([value, label]) => (
                              <option value={value} key={value}>
                                {label}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                      <label>
                        显示顺序
                        <input
                          type="number"
                          min={0}
                          max={1000000}
                          step={1}
                          required
                          value={form.sortOrder}
                          onChange={(event) =>
                            editor.edit(item, {
                              sortOrder: Number(event.target.value),
                            })
                          }
                        />
                      </label>
                    </div>
                    {form.status === "published" &&
                      form.eventId &&
                      loaderData.events.find((item) => item.id === form.eventId)
                        ?.status !== "published" && (
                        <p className="event-admin__notice">
                          照片已关联尚未公开的活动；活动公开后，这张照片才会出现在公开浏览中。
                        </p>
                      )}
                    {form.status === "unpublished" && (
                      <p className="event-admin__notice">
                        保存后，照片会从官网的公开列表中隐藏，原资料仍保留。
                      </p>
                    )}

                    {item.error && (
                      <p className="event-admin__error" role="alert">
                        {item.error}
                      </p>
                    )}
                    <button
                      className="event-admin__primary"
                      disabled={!editor.pending.includes(item)}
                      type="submit"
                    >
                      {item.stage === "saving"
                        ? "保存中…"
                        : item.stage === "saved"
                          ? "已保存"
                          : item.stage === "failed"
                            ? "重新保存"
                            : form.status === "published"
                              ? "保存并发布照片"
                              : form.status === "unpublished"
                                ? "保存并下架照片"
                                : "保存照片草稿"}
                    </button>
                  </fieldset>
                </form>
              );
            })}
          </div>
        </section>
      )}
      {total > 0 && (
        <div className="photo-return">
          <button type="button" onClick={editor.open}>
            返回编辑区 · {total} 张
          </button>
        </div>
      )}
      <div className="event-admin__filters">
        <label>
          查找照片
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="照片说明、栏目或活动名称"
          />
        </label>
        <label>
          照片状态
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="all">全部状态</option>
            {Object.entries(contentStatusLabels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          筛选栏目
          <select
            value={seriesFilter}
            onChange={(event) => setSeriesFilter(event.target.value)}
          >
            <option value="all">全部栏目</option>
            <option value="none">未归属栏目</option>
            {loaderData.series.map((item) => (
              <option value={item.id} key={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="event-admin__note" aria-live="polite">
        显示 {visible.length} / {photos.length} 张照片 · 图片按需加载
      </p>
      {visible.length ? (
        <div className="content-grid content-grid--photos">
          {visible.map((photo) => (
            <article className="content-card" key={photo.id}>
              <button
                className="content-card__image-button"
                type="button"
                disabled={locked}
                onClick={() => editor.select(photo, true)}
                aria-label={`编辑照片：${photo.alt}`}
              >
                <img
                  src={adminPhotoPreview(photo)}
                  alt={photo.alt}
                  width={photo.width}
                  height={photo.height}
                  loading="lazy"
                  decoding="async"
                />
              </button>
              <div className="content-card__body">
                <span
                  className={`event-admin__badge event-admin__badge--${photo.status}`}
                >
                  {contentStatusLabels[photo.status]}
                </span>
                <h2>{photo.alt}</h2>
                <p>{seriesName(photo.seriesId)}</p>
                {photo.eventId && (
                  <p className="content-card__summary">
                    {eventName(photo.eventId)}
                  </p>
                )}
                <p className="event-admin__note">
                  {photo.width} × {photo.height}
                  {!photo.mediaId && " · 历史照片"}
                </p>
                <div className="photo-library-actions">
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => editor.select(photo, true)}
                  >
                    编辑照片
                  </button>
                  <label>
                    <input
                      type="checkbox"
                      aria-label={"选中照片 " + photo.alt}
                      disabled={locked}
                      checked={editor.items.some(
                        (i) => i.photo?.id === photo.id,
                      )}
                      onChange={() => editor.select(photo)}
                    />
                    选择
                  </label>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="event-admin__panel">
          <h2>没有符合条件的照片</h2>
          <p>
            {photos.length
              ? "调整筛选条件，或上传新照片。"
              : "上传新照片，或把官网原有照片导入管理目录。"}
          </p>
        </section>
      )}
      <details className="event-admin__panel">
        <summary>官网历史照片</summary>
        <p>
          将当前照片墙的历史照片加入管理目录，之后可修改说明、归属栏目和显示状态。重复导入会保留已有修改。
        </p>
        <button
          type="button"
          disabled={locked}
          onClick={() => void importLegacy()}
        >
          {busy ? "正在处理…" : "导入官网已有照片"}
        </button>
        <p className="event-admin__note">
          历史照片原文件保留；从官网下架不会清除此前公开文件的外部缓存。
        </p>
      </details>
      {error && (
        <p className="event-admin__error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="event-admin__success" role="status">
          {message}
        </p>
      )}
    </AdminShell>
  );
}
