import { useEffect, useRef, useState } from "react";
import { Microphone, Stop } from "@phosphor-icons/react/ssr";

type Listener = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (e: { results: SpeechRecognitionResultList; resultIndex: number }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type Engine = new () => Listener;

export function Dictation({
  zh,
  disabled,
  active,
  listen,
  append,
  fallback,
}: {
  zh: boolean;
  disabled: boolean;
  active: boolean;
  listen: (v: boolean) => void;
  append: (s: string) => void;
  fallback: () => void;
}) {
  const current = useRef<Listener | null>(null);
  const [message, show] = useState("");
  useEffect(
    () => () => {
      const old = current.current;
      current.current = null;
      old?.abort();
    },
    [],
  );
  const hint = zh ? "点信纸，使用键盘上的麦克风听写。" : "Tap the page and use your keyboard microphone.";
  function toggle() {
    if (current.current) {
      current.current.stop();
      return;
    }
    const w = window as Window & { SpeechRecognition?: Engine; webkitSpeechRecognition?: Engine };
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition) {
      show(hint);
      fallback();
      return;
    }
    try {
      const r = new Recognition();
      current.current = r;
      r.lang = zh ? "zh-CN" : "en-US";
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        if (current.current !== r) return;
        let draft = "",
          final = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const result = e.results[i];
          if (result.isFinal) final += result[0].transcript;
          else draft += result[0].transcript;
        }
        if (final) append(final);
        show(draft);
      };
      r.onerror = () => {
        if (current.current === r) show(hint);
      };
      r.onend = () => {
        if (current.current !== r) return;
        current.current = null;
        listen(false);
        show((prev) => (prev === hint ? prev : ""));
      };
      show("");
      listen(true);
      r.start();
    } catch {
      current.current = null;
      listen(false);
      show(hint);
      fallback();
    }
  }
  return (
    <div className="ny-dictation">
      <button type="button" aria-pressed={active} onClick={toggle} disabled={disabled}>
        {active ? <Stop weight="fill" /> : <Microphone weight="fill" />}
        {active ? (zh ? "结束听写" : "Stop dictation") : zh ? "语音输入" : "Dictate"}
      </button>
      <small role="status">
        {message ||
          (active
            ? zh
              ? "正在听…"
              : "Listening…"
            : zh
              ? "使用浏览器听写，可能通过其在线语音服务处理。"
              : "Your browser may use an online dictation service.")}
      </small>
    </div>
  );
}
