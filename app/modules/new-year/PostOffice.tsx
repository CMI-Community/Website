import { useLocation } from "react-router";
import { QRCodeSVG } from "qrcode.react";
import { eventPath } from "./season";
import { useEffect, useRef, useState } from "react";
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowRight,
  Check,
  DownloadSimple,
  EnvelopeOpen,
  PaperPlaneTilt,
  PencilSimple,
  X,
} from "@phosphor-icons/react/ssr";
import { call, type LiveBoard } from "./board";
import { letters, downloadFile, saveCopy, type LetterFile } from "./letters";
import { useName, track } from "./participation-log";
import { Clip, Recorder } from "./Recorder";
import { Dictation } from "./Dictation";
import { OpenLetters } from "./OpenLetters";
import "./post-office.css";

const prompts = {
  past: [
    [
      "这一年，有没有哪一天，你希望有人对你说声「辛苦了」？",
      "Which day this year deserved a little more kindness?",
    ],
    [
      "在清迈，哪一顿饭你还记得坐在身边的人？",
      "Which Chiang Mai dinner can you still picture? Who sat beside you?",
    ],
    [
      "如果能回到做那个决定的前一晚，你想告诉自己什么？",
      "What would you say to yourself the night before that big decision?",
    ],
    ["有件小事，别人可能早就忘了。你为什么还记得？", "What small moment are you still carrying with you?"],
  ],
  future: [
    [
      "明年的今天，你想在哪里醒来？睁开眼，第一件事想做什么？",
      "Where do you hope to wake up a year from today? What will you do first?",
    ],
    ["有谁是你想再见一面的人？你们会约在哪里？", "Who would you love to see again? Where would you meet?"],
    [
      "如果明年只能留一个晚上给自己，你想怎么过？",
      "If you kept one whole evening for yourself, how would you spend it?",
    ],
    [
      "一年以后，什么变化会让你说，嗯，这日子是我想过的？",
      "What change would make you say, this is the life I wanted?",
    ],
  ],
};
type Print = Awaited<ReturnType<typeof import("./letterpress").composePaper>>;
type Preview = { paper: Print; index: number; image: Blob };
function blank(year: LetterFile["year"] = "future"): LetterFile {
  return { id: "", year, text: "", author: "", clips: [], at: 0 };
}

export function PostOffice({ zh, live }: { zh: boolean; live: LiveBoard }) {
  const { search } = useLocation();
  const [doc, show] = useState(() =>
      blank(new URLSearchParams(search).get("to") === "2026" ? "past" : "future"),
    ),
    [list, files] = useState<LetterFile[]>([]);
  const [busy, wait] = useState(false),
    [recording, record] = useState(false),
    [listening, listen] = useState(false);
  const [personal, sign] = useState(false),
    [dirty, mark] = useState(false),
    [prompt, next] = useState(0);
  const [confirm, ask] = useState<"delete" | "replace" | "publish">(),
    [pending, select] = useState<LetterFile>();
  const [preview, display] = useState<Preview>(),
    [info, say] = useState("");
  const [posted, sent] = useState(false);
  const receipt = useRef(""),
    editor = useRef<HTMLTextAreaElement>(null),
    paperTop = useRef<HTMLDivElement>(null);
  const portrait = useRef<HTMLImageElement>(null);
  const name = useName();
  const author = personal ? doc.author : name;
  const year = doc.year === "past" ? "2026" : "2027";
  const title = zh ? "写给 " + year + " 年的我" : "Dear " + year + " me";
  const disabled = busy || recording || listening;
  const valid = !!doc.text.trim();
  const stamp = () => ({ ...doc, id: doc.id || crypto.randomUUID(), author, at: Date.now() });
  const saved = !!doc.id && list.some((item) => item.id === doc.id);
  const hint = prompts[doc.year][prompt][zh ? 0 : 1];
  useEffect(() => {
    let active = true;
    void letters("read")
      .then((all) => {
        if (active) files(all);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty && !recording && !listening) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, recording, listening]);
  useEffect(() => {
    if (!preview || !portrait.current) return;
    const link = URL.createObjectURL(preview.image);
    portrait.current.src = link;
    return () => URL.revokeObjectURL(link);
  }, [preview]);
  function change(patch: Partial<LetterFile>) {
    show((d) => ({ ...d, ...patch }));
    mark(true);
    ask(undefined);
    say("");
    sent(false);
    receipt.current = "";
  }
  function open(value: LetterFile) {
    show(value);
    sign(!!value.id);
    mark(false);
    ask(undefined);
    say("");
    next(0);
    display(undefined);
    sent(false);
    receipt.current = "";
  }
  function replace(value: LetterFile) {
    if (dirty && (valid || doc.clips.length)) {
      select(value);
      ask("replace");
    } else open(value);
  }
  function note(file: LetterFile) {
    track("letter:" + file.id, { kind: file.year, voices: file.clips.length });
  }
  async function save(remove = false) {
    wait(true);
    ask(undefined);
    const file = stamp();
    try {
      const all = await letters(remove ? "remove" : "write", file);
      files(all);
      if (remove) {
        track("letter:" + file.id);
        open(blank(doc.year));
        say(zh ? "已从本机移除。" : "Removed from this device.");
      } else {
        note(file);
        show(file);
        sign(true);
        mark(false);
        say(zh ? "已收进这台设备的信匣。" : "Filed on this device.");
      }
    } catch {
      say(zh ? "本机无法保存，请下载副本。" : "Storage unavailable. Download a copy.");
    } finally {
      wait(false);
    }
  }
  async function print(index = 0) {
    wait(true);
    say("");
    ask(undefined);
    try {
      const file = stamp();
      const paper = preview?.paper ?? (await (await import("./letterpress")).composePaper(file, zh));
      const image = await paper.render(index);
      show(file);
      sign(true);
      display({ paper, index, image });
      requestAnimationFrame(() => paperTop.current?.scrollIntoView({ block: "start" }));
    } catch {
      say(
        zh ? "暂时无法生成信纸，请重试或下载原文。" : "Could not make the image. Retry or download the text.",
      );
    } finally {
      wait(false);
    }
  }
  async function publish() {
    if (!preview || !valid || posted || busy) return;
    wait(true);
    say("");
    try {
      receipt.current ||= crypto.randomUUID();
      await call("/letters", false, {
        publish: true,
        receipt: receipt.current,
        year,
        author,
        body: doc.text,
      });
      note(doc);
      sent(true);
      ask(undefined);
      if (!doc.clips.length) mark(false);
      say(zh ? "信已寄到下方的公开信栏，火边的朋友也能读到。" : "Shared below and by the fire.");
      window.dispatchEvent(new Event("nye:published"));
      void live.refresh();
    } catch (error) {
      say(error instanceof Error ? error.message : zh ? "没有寄出，请重试。" : "Could not send. Try again.");
    } finally {
      wait(false);
    }
  }
  function download() {
    if (!preview) return;
    downloadFile(
      preview.image,
      "CMI-" + year + "-" + doc.id.slice(0, 8) + "-" + (preview.index + 1) + ".png",
    );
    note(doc);
    if (!doc.clips.length && preview.paper.count === 1) mark(false);
    say(
      zh ? "图片已生成。手机也可以长按信纸保存。" : "Your image is ready. On mobile, press and hold to save.",
    );
  }
  function dictate(text: string) {
    const el = editor.current;
    const old = el?.value ?? doc.text;
    const start = el?.selectionStart ?? old.length,
      end = el?.selectionEnd ?? start;
    const joined = old.slice(0, start) + text + old.slice(end);
    if (joined.length > 10000) {
      say(zh ? "这封信已写满，可以再写一封。" : "This letter is full.");
      return;
    }
    change({ text: joined });
    requestAnimationFrame(() => editor.current?.setSelectionRange(start + text.length, start + text.length));
  }
  return (
    <section id="letter" className="ny-post" aria-labelledby="ny-post-title">
      <div className="ny-width ny-post-grid">
        <div className="ny-post-invite">
          <div className="ny-post-label">
            <EnvelopeOpen weight="duotone" />
            {zh ? "CMI 跨年邮局" : "CMI NEW YEAR POST"}
          </div>
          <h2 id="ny-post-title">{zh ? "写一封信" : "Write a letter"}</h2>
          <p>
            {zh
              ? "一年以后，你还会记得今晚和谁坐在一起，聊了些什么吗？"
              : "A year from now, will you remember who sat beside you tonight and what you talked about?"}
          </p>
          <p>
            {zh
              ? "趁还记得，把这一天留给未来的自己。也可以回头，给这一年里某个很不容易的自己，写几句迟到的话。"
              : "Keep this evening for your future self. Or send a few overdue words to the person who got you through this year."}
          </p>
          <div className="ny-post-prompt">
            <small>{zh ? "如果一时不知从哪儿写起" : "Somewhere to begin"}</small>
            <p key={year + prompt}>{hint}</p>
            <button type="button" onClick={() => next((prompt + 1) % prompts[doc.year].length)}>
              <ArrowClockwise />
              {zh ? "换个开头" : "Another idea"}
            </button>
          </div>
        </div>
        <div id="write" className="ny-desk-pad" ref={paperTop}>
          <div className="ny-post-controls">
            <div className="ny-address-to">
              {(["past", "future"] as const).map((value, i) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === doc.year}
                  disabled={disabled || !!preview}
                  onClick={() => {
                    if (value !== doc.year) {
                      change({ year: value });
                      next(0);
                    }
                  }}
                >
                  {zh ? ["回望 2026", "寄语 2027"][i] : ["To 2026", "To 2027"][i]}
                </button>
              ))}
            </div>
            {list.length > 0 && (
              <select
                aria-label={zh ? "本机信匣" : "On this device"}
                disabled={disabled}
                value={saved ? doc.id : ""}
                onChange={(e) => replace(list.find((x) => x.id === e.target.value) || blank(doc.year))}
              >
                <option value="">
                  {zh ? "本机信匣" : "Letters"} · {list.length}
                </option>
                {list.map((x, i) => (
                  <option key={x.id} value={x.id}>
                    {x.year === "past" ? 2026 : 2027} · {list.length - i} ·{" "}
                    {x.text.slice(0, 12) || (zh ? "语音信" : "Voice")}
                  </option>
                ))}
              </select>
            )}
          </div>
          {preview ? (
            <div className="ny-finished">
              <img ref={portrait} alt={title} />
              {preview.paper.count > 1 && (
                <div className="ny-page-turn">
                  <button disabled={busy || !preview.index} onClick={() => void print(preview.index - 1)}>
                    <ArrowLeft />
                    {zh ? "上一页" : "Previous"}
                  </button>
                  {preview.index + 1} / {preview.paper.count}
                  <button
                    disabled={busy || preview.index + 1 === preview.paper.count}
                    onClick={() => void print(preview.index + 1)}
                  >
                    {zh ? "下一页" : "Next"}
                    <ArrowRight />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="ny-paper">
              <Postmark />
              <label htmlFor="ny-writing">{title}</label>
              <textarea
                ref={editor}
                id="ny-writing"
                aria-label={zh ? "跨年信" : "Your letter"}
                rows={6}
                maxLength={10000}
                readOnly={busy || recording}
                placeholder={
                  zh
                    ? doc.year === "past"
                      ? "还有一件事，想好好谢谢你……"
                      : "希望你打开这封信时，还记得……"
                    : "As I write this, I’m thinking of…"
                }
                value={doc.text}
                onChange={(e) => change({ text: e.target.value })}
              />
              <div className="ny-sign-line">
                <span>31 December 2026</span>
                <input
                  aria-label={zh ? "信件落款" : "Sign your letter"}
                  placeholder={zh ? "落款 · 可留空" : "Your name · optional"}
                  maxLength={24}
                  value={author}
                  disabled={disabled}
                  onChange={(e) => {
                    sign(true);
                    change({ author: e.target.value });
                  }}
                />
              </div>
              <Dictation
                zh={zh}
                disabled={busy || recording}
                active={listening}
                listen={listen}
                append={dictate}
                fallback={() => editor.current?.focus()}
              />
            </div>
          )}
          {!preview && (
            <details className="ny-voice-memo">
              <summary>
                {zh ? "附一段自己的声音 · 只留在本机" : "Add a private voice note"}
                {doc.clips.length ? " (" + doc.clips.length + ")" : ""}
              </summary>
              {doc.clips.map((file, i) => (
                <div className="ny-clip" key={i}>
                  <Clip file={file} />
                  <button
                    aria-label={zh ? "删掉录音" : "Remove recording"}
                    disabled={disabled}
                    onClick={() => change({ clips: doc.clips.filter((c) => c !== file) })}
                  >
                    <X />
                  </button>
                </div>
              ))}
              <Recorder
                zh={zh}
                disabled={busy || listening}
                onBusy={record}
                receive={(file) => change({ clips: [...doc.clips, file] })}
              />
            </details>
          )}
          <div className="ny-mail-actions">
            {preview ? (
              <>
                <button type="button" disabled={busy} className="ny-mail-main" onClick={download}>
                  <DownloadSimple />
                  {zh ? (preview.paper.count > 1 ? "保存本页图片" : "保存图片") : "Save image"}
                </button>
                {live.board?.open && !posted && (
                  <button disabled={busy} onClick={() => ask("publish")}>
                    <PaperPlaneTilt />
                    {zh ? "公开寄出" : "Publish"}
                  </button>
                )}
                <button
                  disabled={busy}
                  onClick={() => {
                    display(undefined);
                    ask(undefined);
                    say("");
                  }}
                >
                  <PencilSimple />
                  {zh ? "继续写" : "Edit"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="ny-mail-main"
                  disabled={!valid || disabled}
                  onClick={() => void print()}
                >
                  <EnvelopeOpen />
                  {zh ? "写好了，看看信纸" : "Preview letter"}
                </button>
                <button disabled={disabled || !(valid || doc.clips.length)} onClick={() => void save()}>
                  {zh ? "存到本机" : "Save here"}
                </button>
              </>
            )}
            {(valid || !!doc.clips.length || saved) && (
              <button type="button" disabled={disabled} onClick={() => replace(blank(doc.year))}>
                {zh ? "再写一封" : "New letter"}
              </button>
            )}
          </div>
          {!!confirm && (
            <div className="ny-seal">
              <p>
                {confirm === "publish"
                  ? zh
                    ? "全文和落款将在跨年邮局与篝火公屏公开，也会收进活动记录。录音只留在本机。"
                    : "Your text and signature will be public here, at the fire and in the event archive. Audio stays private."
                  : confirm === "delete"
                    ? zh
                      ? "删除本机的这封信和录音？已公开的信需在下方另行撤回。"
                      : "Delete this local copy? Public letters are withdrawn separately."
                    : zh
                      ? "放下这封未保存的信，换一张信纸？"
                      : "Leave this unsaved draft?"}
              </p>
              <button
                disabled={busy}
                onClick={() =>
                  confirm === "publish"
                    ? void publish()
                    : confirm === "delete"
                      ? void save(true)
                      : open(pending || blank(doc.year))
                }
              >
                <Check />
                {confirm === "publish"
                  ? zh
                    ? "确认公开全文"
                    : "Confirm publication"
                  : zh
                    ? "确认"
                    : "Confirm"}
              </button>
              <button disabled={busy} onClick={() => ask(undefined)}>
                {zh ? "取消" : "Cancel"}
              </button>
            </div>
          )}
          <p className="ny-mail-status" role="status">
            {info}
          </p>
          {(valid || !!doc.clips.length || saved) && (
            <div className="ny-local-actions">
              <button
                disabled={disabled}
                onClick={() =>
                  void saveCopy(stamp(), title).catch(() => say(zh ? "请重试下载。" : "Please retry."))
                }
              >
                {zh ? (doc.clips.length ? "下载含录音的副本" : "下载原文") : "Download original"}
              </button>
              {saved && (
                <button disabled={disabled} onClick={() => ask("delete")}>
                  {zh ? "删除本机副本" : "Delete local copy"}
                </button>
              )}
            </div>
          )}
        </div>
        <OpenLetters live={live} zh={zh} />
      </div>
    </section>
  );
}

function Postmark() {
  return (
    <header>
      <div>
        <img src="/brand/cmi-community-logo.png" alt="" />
        CMI Community
      </div>
      <small>CHIANG MAI　 /　 31 DEC 2026</small>
      <div className="ny-postage" aria-hidden>
        <span>CMI　✦　27</span>
        <i>
          CHIANG MAI<b>31.12.2026</b>✦　CMI　✦
        </i>
      </div>
    </header>
  );
}

// A projected invitation never mounts the editor or reads this browser's letters.
export function LetterStage({ zh, host, origin }: { zh: boolean; host: boolean; origin: string }) {
  const [year, setYear] = useState(2027);
  const href = eventPath + "?to=" + year + (zh ? "" : "&lang=en") + "#write";
  const prompt =
    year === 2026
      ? zh
        ? "这一年，哪一天的你最想听到一句「辛苦了」？"
        : "On which day this year did you most need a few kind words?"
      : zh
        ? "一年后的今天，你想和谁坐在一起，聊些什么？"
        : "A year from tonight, who would you like to be sitting with, and what would you talk about?";
  return (
    <section className="ny-post ny-letter-stage" aria-labelledby="ny-letter-title">
      <div className="ny-letter-invite">
        <div className="ny-post-label">
          <EnvelopeOpen weight="duotone" />
          {zh ? "CMI 跨年邮局" : "CMI NEW YEAR POST"}
        </div>
        <h1 id="ny-letter-title">{zh ? "写一封信" : "Write a letter"}</h1>
        <p>{prompt}</p>
        <div className="ny-address-to">
          {[2026, 2027].map((value) => (
            <button key={value} type="button" aria-pressed={year === value} onClick={() => setYear(value)}>
              {zh ? "写给 " : "To "}
              {value}
            </button>
          ))}
        </div>
        <small>
          {zh
            ? "信可以只留给自己。确认公开后，大家才会读到。"
            : "Keep it to yourself or choose to publish it."}
        </small>
      </div>
      <div className="ny-desk-pad">
        <div className="ny-paper">
          <Postmark />
          <QRCodeSVG
            value={origin + href}
            title={zh ? "扫码写信" : "Scan to write"}
            size={256}
            level="M"
            marginSize={4}
            fgColor="#102947"
          />
          <strong>{zh ? "扫码写给 " + year + " 年的自己" : "Scan to write to your " + year + " self"}</strong>
          {!host && <a href={href}>{zh ? "在这台设备上写信" : "Write on this device"} ↗</a>}
        </div>
      </div>
    </section>
  );
}
