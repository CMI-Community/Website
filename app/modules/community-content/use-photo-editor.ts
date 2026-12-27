import { useEffect, useRef, useState } from "react";
import { adminApi, errorMessage } from "../activities/admin-client";
import { type CommunityPhoto, type PhotoInput } from "./content-schema";
import { checkSource, PHOTO_LIMIT, runQueue } from "./photo-processing";
import {
  preparePhoto,
  preparePreview,
  type PreparedPhoto,
} from "./photo-client";

type Fields = Omit<PhotoInput, "mediaId">;
type EditorItem = {
  key: string;
  photo?: CommunityPhoto;
  fields: Fields;
  file?: File;
  preview?: Blob;
  ready?: PreparedPhoto;
  stage:
    | "queued"
    | "processing"
    | "invalid"
    | "ready"
    | "saving"
    | "saved"
    | "failed";
  error?: string;
};
const empty: Fields = {
  alt: "",
  eventId: null,
  seriesId: null,
  sortOrder: 0,
  status: "draft",
};
function fromPhoto({
  alt,
  eventId,
  seriesId,
  sortOrder,
  status,
}: CommunityPhoto): Fields {
  return { alt, eventId, seriesId, sortOrder, status };
}

export function usePhotoEditor(onSave: (photo: CommunityPhoto,file?: File) => void) {
  const [items, setItems] = useState<EditorItem[]>([]);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(0);
  const active = useRef(new Map<string, AbortController>());
  const queue = useRef(Promise.resolve());

  const dirty = items.filter((i) => i.stage !== "saved");
  const processing = items.some(
    (i) => i.stage === "queued" || i.stage === "processing",
  );
  const pending = dirty.filter(
    (i) => i.stage === "ready" || i.stage === "failed",
  );
  const hasChanges = dirty.length > 0;
  useEffect(() => {
    const requests = active.current;
    return () => {
      for (const job of requests.values()) job.abort();
      requests.clear();
    };
  }, []);
  useEffect(() => {
    if (!hasChanges) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasChanges]);

  function open() {
    setOpened(true);
    requestAnimationFrame(() =>
      document
        .getElementById("photo-editor")
        ?.scrollIntoView({ block: "start" }),
    );
  }
  function update(key: string, patch: Partial<EditorItem>) {
    setItems((old) =>
      old.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }
  function edit(item: EditorItem, patch: Partial<Fields>) {
    setMessage("");
    update(item.key, {
      fields: { ...item.fields, ...patch },
      ...(item.stage === "saved" ? { stage: "ready" as const } : {}),
    });
  }
  function remove(key: string) {
    active.current.get(key)?.abort();
    active.current.delete(key);
    setItems((old) => old.filter((item) => item.key !== key));
    setError("");
    setMessage("");
  }
  function clear() {
    if (
      hasChanges &&
      !window.confirm("清空编辑区会丢弃尚未保存的修改，确定继续吗？")
    )
      return;
    for (const job of active.current.values()) job.abort();
    active.current.clear();
    setItems([]);
    setMessage("");
    setError("");
    setOpened(false);
  }
  function select(photo: CommunityPhoto, focus = false) {
    const existing = items.find((i) => i.photo?.id === photo.id);
    if (existing && !focus) {
      remove(existing.key);
      return;
    }
    if (!existing && items.length >= PHOTO_LIMIT) {
      setError("一次最多编辑 50 张，请先移出部分照片。");
      open();
      return;
    }
    const key = existing?.key ?? crypto.randomUUID();
    if (!existing)
      setItems((old) => [
        ...old,
        { key, fields: fromPhoto(photo), stage: "saved", photo },
      ]);
    setOpened(true);
    setError("");
    setMessage("");
    if (focus)
      requestAnimationFrame(() =>
        document.getElementById(key)?.scrollIntoView({ block: "start" }),
      );
  }

  function prepare(key: string, file: File) {
    const controller = new AbortController();
    active.current.get(key)?.abort();
    active.current.set(key, controller);
    const signal = controller.signal;
    // Queue each preview before any full-size encodes from the same selection.
    // Keep only one decoded original in memory, even with 50 open editors.
    function fail(e: unknown) {
      if (signal.aborted) return;
      active.current.delete(key);
      update(key, { stage: "invalid", error: errorMessage(e) });
    }
    queue.current = queue.current
      .then(async () => {
        if (signal.aborted) return;
        const preview = await preparePreview(file, signal);
        if (signal.aborted) return;
        update(key, { preview });
        queue.current = queue.current
          .then(async () => {
            if (signal.aborted) return;
            update(key, { stage: "processing" });
            const ready = await preparePhoto(file, signal, preview);
            if (signal.aborted) return;
            active.current.delete(key);
            update(key, { ready, stage: "ready", error: undefined });
          })
          .catch(fail);
      })
      .catch(fail);
  }

  function addFiles(files: File[], replace?: EditorItem) {
    if (!files.length) return;
    setMessage("");
    setError("");
    const remaining = PHOTO_LIMIT - items.length;
    if (!replace && files.length > remaining) {
      setError(
        "一次最多 50 张。本次选择了 " +
          files.length +
          " 张，还可添加 " +
          remaining +
          " 张。已保留原有编辑内容，请重新选择。",
      );
      return;
    }
    const added: EditorItem[] = [];
    const problems: string[] = [];
    for (const file of files) {
      try {
        checkSource(file.size, file.type);
      } catch (e) {
        problems.push(file.name + " · " + errorMessage(e));
        continue;
      }
      const key = crypto.randomUUID();
      added.push({
        key,
        file,
        fields: replace?.fields ?? { ...empty },
        photo: replace?.photo,
        stage: "queued",
      });
    }
    if (problems.length) setError(problems.join(" / "));
    if (!added.length) return;
    if (replace) {
      active.current.get(replace.key)?.abort();
      active.current.delete(replace.key);
      setItems((old) => old.map((i) => (i.key === replace.key ? added[0] : i)));
    } else setItems((old) => [...old, ...added]);
    for (const item of added) prepare(item.key, item.file!);
  }

  async function save(rows: EditorItem[]) {
    if (
      busy ||
      !rows.length ||
      rows.some((item) => item.stage !== "ready" && item.stage !== "failed")
    )
      return;
    setBusy(true);
    setError("");
    setMessage("");
    setCompleted(0);
    let saved = 0,
      failed = 0;
    try {
      await runQueue(rows, 3, async (item) => {
        const { key, fields, photo, ready } = item;
        try {
          if (!fields.alt.trim()) throw new Error("请填写照片说明。");
          if (!photo && !ready) throw new Error("请先等待图片处理完成。");
          update(key, { stage: "saving", error: undefined });
          const headers = new Headers();
          if (photo) headers.set("If-Match", '"v' + photo.version + '"');
          let body: FormData | string = JSON.stringify(fields);
          if (ready) {
            headers.set("Idempotency-Key", key);
            const form = new FormData();
            form.set("file", ready.blob, "photo");
            form.set("thumbnail", ready.thumbnail, "preview");
            form.set("metadata", body);
            body = form;
          }
          const { photo: result } = await adminApi<{ photo: CommunityPhoto }>(
            "/api/v1/admin/photos" +
              (photo ? "/" + encodeURIComponent(photo.id) : ""),
            {
              method: photo ? "PATCH" : "POST",
              headers,
              body,
            },
          );
          update(key, {
            photo: result,
            fields: fromPhoto(result),
            stage: "saved",
            file: undefined,
            preview: undefined,
            ready: undefined,
            error: undefined,
          });
          onSave(result,item.file);
          saved++;
        } catch (e) {
          update(key, { stage: "failed", error: errorMessage(e) });
          failed++;
        } finally {
          setCompleted((n) => n + 1);
        }
      });
      const single = saved === 1 && !failed ? rows[0].fields.status : null;
      const detail = failed
        ? "，" + failed + " 张未保存，请查看对应提示。"
        : single === "unpublished"
          ? "，已下架。"
          : single === "published"
            ? "，已发布。"
            : "。";
      setMessage("照片已保存 " + saved + " 张" + detail);
    } finally {
      setBusy(false);
    }
  }
  return {
    items,
    opened,
    busy,
    error,
    message,
    completed,
    processing,
    pending,
    open,
    edit,
    remove,
    clear,
    select,
    addFiles,
    save,
    collapse: () => setOpened(false),
  };
}
