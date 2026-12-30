import { useState } from "react";
import type { Route } from "./+types/admin-places";
import { cloudflareContext } from "../shared/cloudflare-context";
import { privateHeaders, requireAdminPage } from "../modules/activities/admin.server";
import { AdminShell } from "../modules/activities/AdminShell";
import { adminApi, errorMessage } from "../modules/activities/admin-client";
import { categories, filterPlaces, type Edits, type Message } from "../modules/places/model";
import { links, parseId, places, publicOptions } from "../modules/places/store.server";
import { readNote, type LocalNote } from "../modules/places/notes";
import "../modules/places/admin.css";
export const headers = privateHeaders;
export function meta() {
  return [{ title: "地点管理 · CMI Community" }];
}
export async function loader({ request, context }: Route.LoaderArgs) {
  const { env, ctx } = context.get(cloudflareContext);
  await requireAdminPage(request, env, ctx);
  const params = new URL(request.url).searchParams;
  const list = await places(env.DB);
  const p =
    params.get("id") === "new" ? null : list.find((v) => v.id === parseId(params.get("id") || "")) || list[0];
  const before = parseId(params.get("before") || "") || Number.MAX_SAFE_INTEGER;
  const [options, refs, messages] = await Promise.all([
    publicOptions(env.DB),
    p ? links(env.DB, p.id) : [],
    p
      ? env.DB.prepare(
          "SELECT id,body,name,created,hidden FROM place_messages WHERE place_id=? AND id<? ORDER BY id DESC LIMIT 31",
        )
          .bind(p.id, before)
          .all<Message & { hidden: number }>()
      : { results: [] },
  ]);
  return {
    environment: env.APP_ENV,
    list,
    p,
    options: options.map(({ key, title, image }) => ({ key, title, image })),
    refs: refs.map((x) => x.key),
    messages: messages.results.slice(0, 30),
    more: messages.results.length > 30,
    ai: !!env.PLACE_AI_KEY,
  };
}
const post = <T,>(action: string, value: unknown) =>
  adminApi<T>("/api/v1/admin/places/" + action, { method: "POST", body: JSON.stringify(value) });
const csv = (s: string) =>
  s
    .split(/[,，\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
export default function AdminPlaces(props: Route.ComponentProps) {
  return <Editor key={props.loaderData.p?.id || "new"} {...props.loaderData} />;
}
function Editor({
  environment,
  p,
  list,
  options,
  refs,
  messages,
  more,
  ai,
}: Route.ComponentProps["loaderData"]) {
  const [query, setQuery] = useState(""),
    [f, setF] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const [localNote, setLocalNote] = useState<LocalNote | null>(null);
  const [localError, setLocalError] = useState("");
  async function readDraft(file: File | undefined) {
    setLocalNote(null);
    setLocalError("");
    if (!file || !p) return;
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error();
      const note = readNote(JSON.parse(await file.text()), p);
      if (!note) throw new Error();
      setLocalNote(note);
    } catch {
      setLocalError("请检查手记文件，需包含当前编号和同名地点的推荐内容。");
    }
  }
  const [kind, setKind] = useState("");
  const [selected, setSelected] = useState(refs);
  const [rows, setRows] = useState(messages);
  const [fields, setFields] = useState({
    title: p?.title || "",
    category: p?.category || "food",
    placeId: p?.placeId || "",
    lat: p?.lat?.toString() || "",
    lng: p?.lng?.toString() || "",
    zh: p?.zh || "",
    en: p?.en || "",
    tags: p?.tags.join("\n") || "",
    terms: p?.terms.join("，") || "",
    recommendation: p?.recommendation || "",
    recommendationEn: p?.recommendationEn || "",
    met: p?.met || "",
    facts: "",
  });
  const [suggestion, setSuggestion] = useState<Pick<Edits, "tags" | "terms" | "zh" | "en"> | null>(null);
  const [version, setVersion] = useState(p?.version || 0);
  function bind(k: keyof typeof fields) {
    return {
      value: fields[k],
      onChange: (e: { target: { value: string } }) => setFields({ ...fields, [k]: e.target.value }),
    };
  }
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await task();
    } catch (e) {
      setNotice(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  function save() {
    return run(async () => {
      const { title, category, recommendation, recommendationEn, met, zh, en } = fields;
      const saved = await post<{ id: number; version: number }>(String(p?.id || "new"), {
        title,
        category,
        recommendation,
        recommendationEn,
        met,
        zh,
        en,
        version,
        placeId: fields.placeId.trim() || null,
        lat: fields.lat.trim() ? Number(fields.lat) : null,
        lng: fields.lng.trim() ? Number(fields.lng) : null,
        tags: csv(fields.tags),
        terms: csv(fields.terms),
        links: selected,
      } satisfies Edits);
      if (!p) {
        location.assign("?id=" + saved.id);
        return;
      }
      setVersion(saved.version);
      setNotice("已保存，重新打开地点页即可看到更新。");
    });
  }
  return (
    <AdminShell environment={environment} title="地点管理">
      <div className="places-admin">
        <aside>
          <a href="?id=new">＋ 新增地点</a>
          <input
            type="search"
            placeholder="搜店名、标签或商品"
            aria-label="选择地点"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <nav>
            {filterPlaces(list, query).map((item) => (
              <a key={item.id} href={"?id=" + item.id} aria-current={item.id === p?.id ? "page" : undefined}>
                {item.id} · {item.title} {item.comments > 0 && <b>({item.comments})</b>}
              </a>
            ))}
          </nav>
        </aside>
        <div>
          {p && (
            <a href={"/map/" + p.id} target="_blank" rel="noreferrer">
              查看地点页 ↗
            </a>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <fieldset disabled={busy}>
              <legend>社区推荐</legend>
              {p && (
                <details>
                  <summary>从本机手记读入这一处</summary>
                  <small>
                    选一份从「CMI 地点手记」导出的
                    JSON。文件留在本机，核对后可填入非空内容，点击保存地点才会更新。
                  </small>
                  <input
                    type="file"
                    aria-label="选择手记文件"
                    accept=".json"
                    onChange={(e) => {
                      void readDraft(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  {localError && <small role="alert">{localError}</small>}
                  {localNote && (
                    <div>
                      <p>{localNote.met}</p>
                      <p>{localNote.recommendation}</p>
                      <p>{localNote.recommendationEn}</p>
                      <button
                        type="button"
                        onClick={() => {
                          setFields((old) => ({ ...old, ...localNote }));
                          setLocalNote(null);
                        }}
                      >
                        填入当前表单
                      </button>
                    </div>
                  )}
                </details>
              )}
              <label>
                初遇时间（选填，可只写年份或季节）
                <input maxLength={80} {...bind("met")} />
              </label>
              <label>
                我们为什么推荐
                <textarea maxLength={2400} rows={4} {...bind("recommendation")} />
              </label>
              <label>
                英文推荐（选填）
                <textarea maxLength={3600} rows={3} {...bind("recommendationEn")} />
              </label>
              {p?.note && <p>原清单备注 · {p.note}</p>}
            </fieldset>
            <fieldset disabled={busy}>
              <legend>地点与导航</legend>
              <label>
                名称
                <input required maxLength={180} {...bind("title")} />
              </label>
              <label>
                分类
                <select {...bind("category")}>
                  {Object.entries(categories).map(([k, v]) => (
                    <option value={k} key={k}>
                      {v[0]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Google Place ID（没有时请填写坐标）
                <input pattern="[a-zA-Z0-9_\-]{5,256}" {...bind("placeId")} />
              </label>
              <div className="admin-coordinates">
                <label>
                  纬度
                  <input
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    required={!!fields.lng || !fields.placeId}
                    {...bind("lat")}
                  />
                </label>
                <label>
                  经度
                  <input
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    required={!!fields.lat || !fields.placeId}
                    {...bind("lng")}
                  />
                </label>
              </div>
              {p?.pointSource && <small>原坐标来源 · {p.pointSource}</small>}
            </fieldset>
            <fieldset disabled={busy}>
              <legend>双语介绍与检索</legend>
              <details>
                <summary>用 AI 起草标注</summary>
                <label>
                  可用的商家自述、服务与授权反馈要点（仅供生成，不保存原文）
                  <textarea rows={4} maxLength={2400} {...bind("facts")} />
                </label>
                <small>
                  仅发送名称、分类和上方资料给 OpenAI。请勿输入私人信息或复制 Google 评论。推荐文字需另写。
                </small>
                <button
                  type="button"
                  disabled={!ai || !fields.facts.trim() || !fields.title.trim()}
                  onClick={() =>
                    void run(async () => {
                      setSuggestion(
                        await post("suggest", {
                          title: fields.title,
                          category: fields.category,
                          facts: fields.facts,
                        }),
                      );
                    })
                  }
                >
                  {ai ? "生成建议" : "尚未配置地点标注密钥"}
                </button>
                {suggestion && (
                  <div>
                    <p>{suggestion.zh}</p>
                    <p>{suggestion.en}</p>
                    <p>{suggestion.tags.join(" · ")}</p>
                    <p>{suggestion.terms.join("、")}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setFields({
                          ...fields,
                          ...suggestion,
                          tags: suggestion.tags.join("\n"),
                          terms: suggestion.terms.join("，"),
                        });
                        setSuggestion(null);
                      }}
                    >
                      替换表单中的简介和标注
                    </button>
                  </div>
                )}
              </details>
              <label>
                中文简介
                <textarea rows={3} required maxLength={900} {...bind("zh")} />
              </label>
              <label>
                英文简介
                <textarea rows={3} required maxLength={1200} {...bind("en")} />
              </label>
              <label>
                公开标签（每行一组，例如 亲子友好|Family friendly）
                <textarea rows={3} {...bind("tags")} />
              </label>
              <label>
                隐藏检索词（用逗号隔开，勿填隐私）
                <textarea rows={4} {...bind("terms")} />
              </label>
            </fieldset>
            <fieldset disabled={busy}>
              <legend>关联照片、活动和栏目</legend>
              <label>
                内容类型
                <select value={kind} onChange={(event) => setKind(event.target.value)}>
                  <option value="">全部 · 已选 {selected.length} 项</option>
                  <option value="chosen">只看已选</option>
                  <option value="event:">活动</option>
                  <option value="series:">栏目</option>
                  <option value="photo:">照片</option>
                </select>
              </label>
              <input
                aria-label="筛选关联内容"
                value={f}
                placeholder="查找已公开的内容"
                onChange={(e) => setF(e.target.value)}
              />
              <div className="place-options">
                {options
                  .filter(
                    (o) =>
                      (kind === "chosen" ? selected.includes(o.key) : o.key.startsWith(kind)) &&
                      o.title.toLowerCase().includes(f.trim().toLowerCase()),
                  )
                  .map((o) => (
                    <label key={o.key}>
                      <input
                        type="checkbox"
                        checked={selected.includes(o.key)}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked ? [...selected, o.key] : selected.filter((k) => k !== o.key),
                          )
                        }
                      />
                      {o.image && (
                        <img
                          src={o.image}
                          alt=""
                          width={58}
                          height={48}
                          loading="lazy"
                          style={{ objectFit: "cover", borderRadius: 6 }}
                        />
                      )}
                      {o.key.startsWith("photo:") ? "照片" : o.key.startsWith("event:") ? "活动" : "栏目"} ·{" "}
                      {o.title}
                    </label>
                  ))}
              </div>
              {selected
                .filter((key) => !options.some((o) => o.key === key))
                .map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(selected.filter((k) => k !== key))}
                  >
                    移除已下架的关联 · {key}
                  </button>
                ))}
            </fieldset>
            <div className="admin-place-save">
              <button type="submit" className="event-admin__primary" disabled={busy}>
                {busy ? "处理中…" : p ? "保存地点" : "创建地点"}
              </button>
              <span role="status">{notice}</span>
            </div>
          </form>
          {p && (
            <section>
              <h2>留言管理</h2>
              {!rows.length && <p>暂时没有留言。</p>}
              {rows.map((m) => (
                <article key={m.id}>
                  <strong>{m.name || "匿名"}</strong> ·{" "}
                  {new Date(m.created * 1000 + 7 * 3600000).toISOString().slice(0, 16).replace("T", " ")}
                  <p>{m.body}</p>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await post("moderate", { id: m.id, hidden: !m.hidden });
                        setRows(rows.map((x) => (x.id === m.id ? { ...x, hidden: +!m.hidden } : x)));
                      })
                    }
                  >
                    {m.hidden ? "恢复展示" : "隐藏留言"}
                  </button>
                </article>
              ))}
              {more && <a href={"?id=" + p.id + "&before=" + rows.at(-1)!.id}>查看更早的留言</a>}
            </section>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
