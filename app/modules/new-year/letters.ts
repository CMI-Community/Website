export type LetterFile = {
  id: string;
  announce?: boolean;
  year: "past" | "future";
  text: string;
  author: string;
  clips: Blob[];
  at: number;
};
const legacy = "cmi-nye-letter-2027";
export async function letters(op: "read" | "remove" | "write", value?: LetterFile) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open("cmi-nye-2026-letters", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("letters", { keyPath: "id" });
    r.onerror = () => reject(r.error);
    r.onsuccess = () => resolve(r.result);
  });
  try {
    const list = await new Promise<LetterFile[]>((resolve, reject) => {
      const tx = db.transaction("letters", op === "read" ? "readonly" : "readwrite"),
        store = tx.objectStore("letters");
      if (value && op === "write") store.put(value);
      if (value && op === "remove") store.delete(value.id);
      const q = store.getAll();
      tx.oncomplete = () => resolve(q.result as LetterFile[]);
      tx.onabort = () => reject(tx.error);
    });
    try {
      if (value?.id === legacy && op !== "read") localStorage.removeItem(legacy);
      const old = localStorage.getItem(legacy);
      if (old && !list.some((s) => s.id === legacy))
        list.push({ id: legacy, text: old, author: "", year: "future", clips: [], at: 0 });
    } catch {
      /* IndexedDB can be available even without localStorage. */
    }
    return list.sort((a, b) => b.at - a.at);
  } finally {
    db.close();
  }
}
function data(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
export function downloadFile(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function saveCopy(item: LetterFile, title: string) {
  const text = [title, "CMI · Chiang Mai · 2026.12.31", "", item.text, "", item.author].join("\n");
  const name = "CMI-" + (item.year === "past" ? 2026 : 2027) + "-" + item.id.slice(0, 8);
  if (!item.clips.length) {
    downloadFile(new Blob(["\ufeff", text], { type: "text/plain;charset=utf-8" }), name + ".txt");
    return;
  }
  const body = document.createElement("main");
  const p = document.createElement("div");
  p.textContent = text;
  body.appendChild(p);
  for (const file of item.clips) {
    const el = document.createElement("audio");
    el.controls = true;
    el.src = await data(file);
    body.appendChild(el);
  }
  const html =
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CMI · 2026</title><style>body{white-space:pre-wrap;background:#fff7e2;color:#142347;max-width:640px;margin:8vh auto;padding:5%;font:19px/2 Georgia,serif;overflow-wrap:anywhere}audio{max-width:100%;display:block;margin:1em 0}</style>' +
    body.innerHTML;
  downloadFile(new Blob([html], { type: "text/html;charset=utf-8" }), name + ".html");
}
