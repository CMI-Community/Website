import { useCallback, useRef, useState, useEffect } from "react";
import { Microphone, Stop, Waveform } from "@phosphor-icons/react/ssr";
import { maxSeconds, rate, packVoice, validVoice } from "./audio";

async function wave(parts: Blob[]) {
  const ctx = new OfflineAudioContext(1, 1, rate);
  const audio = await ctx.decodeAudioData(await new Blob(parts).arrayBuffer());
  const length = Math.min(audio.length, rate * maxSeconds);
  const mono = new Float32Array(length);
  for (let ch = 0; ch < audio.numberOfChannels; ch++) {
    const input = audio.getChannelData(ch);
    for (let i = 0; i < length; i++) mono[i] += input[i] / audio.numberOfChannels;
  }
  const bytes = packVoice(mono);
  if (!validVoice(bytes)) throw Error();
  return new Blob([bytes], { type: "audio/wav" });
}
export function Clip({ file }: { file: Blob }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    ref.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <audio ref={ref} controls preload="metadata" />;
}
type Recording = {
  recorder?: MediaRecorder;
  cancelled: boolean;
  stop?: () => void;
  started?: number;
  cancelOnRelease?: boolean;
};
export function Recorder({
  zh,
  send,
  inline = false,
  disabled,
  receive,
  onBusy,
}: {
  zh: boolean;
  send?: boolean;
  inline?: boolean;
  disabled?: boolean;
  receive: (file: Blob) => void;
  onBusy: (active: boolean) => void;
}) {
  const active = useRef<Recording | undefined>(undefined);
  const [state, status] = useState<"ready" | "ask" | "record" | "pack">("ready");
  const [seconds, tick] = useState(0),
    [error, say] = useState("");
  const [sliding, slide] = useState(false);
  function outside(e: React.PointerEvent<HTMLButtonElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    return (
      e.clientY < b.top - 12 ||
      e.clientX < b.left - 12 ||
      e.clientX > b.right + 12 ||
      e.clientY > b.bottom + 12
    );
  }
  const stop = useCallback(
    (abort = false) => {
      const r = active.current;
      if (!r) return;
      if (abort) {
        r.cancelled = true;
        active.current = undefined;
        status("ready");
        onBusy(false);
      }
      if (r.recorder?.state === "recording") {
        if (!abort) status("pack");
        r.recorder.stop();
      }
      r.stop?.();
    },
    [onBusy],
  );
  useEffect(() => {
    const cancel = () => {
      if (document.hidden) stop(true);
    };
    document.addEventListener("visibilitychange", cancel);
    return () => {
      document.removeEventListener("visibilitychange", cancel);
      const r = active.current;
      if (r) {
        r.cancelled = true;
        r.stop?.();
        active.current = undefined;
      }
    };
  }, [stop]);
  async function begin() {
    if (disabled || active.current) return;
    const r: Recording = { cancelled: false };
    active.current = r;
    status("ask");
    slide(false);
    onBusy(true);
    say("");
    tick(0);
    function failed(message: string) {
      if (!r.cancelled) {
        stop(true);
        say(message);
      }
    }
    try {
      if (!window.MediaRecorder || !window.OfflineAudioContext || !navigator.mediaDevices?.getUserMedia)
        throw Error();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        video: false,
      });
      let timer = 0;
      r.stop = () => {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
      };
      if (r.cancelled || document.hidden) {
        r.stop();
        if (!r.cancelled) stop(true);
        return;
      }
      const recorder = (r.recorder = new MediaRecorder(stream));
      const parts: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size && !r.cancelled) parts.push(e.data);
      };
      recorder.onerror = () => failed(zh ? "录音被中断，请重试。" : "Recording interrupted.");
      recorder.onstop = async () => {
        r.stop?.();
        if (r.cancelled) return;
        try {
          const file = await wave(parts);
          if (r.cancelled) return;
          active.current = undefined;
          status("ready");
          onBusy(false);
          receive(file);
        } catch {
          failed(zh ? "录音太短或手机无法解码，请重试或打字。" : "Too short or unsupported. Retry or type.");
        }
      };
      recorder.start();
      status("record");
      r.started = performance.now();
      timer = window.setInterval(() => {
        const s = Math.floor((performance.now() - r.started!) / 1000);
        tick(s);
        if (s >= maxSeconds) stop(inline && !!r.cancelOnRelease);
      }, 160);
    } catch {
      failed(
        zh
          ? "无法使用麦克风。请允许录音，或用键盘的语音输入。"
          : "Microphone unavailable. Try keyboard dictation.",
      );
    }
  }
  const recording = state === "record";
  return (
    <div className="ny-record">
      {inline && recording && (
        <div role="status" className="px-meter" data-cancel={sliding}>
          <span>
            <Microphone weight="fill" />
            <Waveform size={32} weight="bold" />
            <Waveform size={32} />
            00:{String(seconds).padStart(2, "0")}
          </span>
          {sliding
            ? zh
              ? "松开取消"
              : "Release to cancel"
            : zh
              ? "松开发送 · 上滑取消"
              : "Release to send · Slide up to cancel"}
        </div>
      )}
      <button
        type="button"
        className="ny-hold"
        title={
          inline
            ? zh
              ? "按住说话，松开发送，上滑取消"
              : "Hold to record. Release to send, slide up to cancel."
            : send
              ? zh
                ? "按住说话，松开发送。也可点两次开始和结束，最长 20 秒。"
                : "Hold and release, or tap twice. Up to 20 seconds."
              : undefined
        }
        data-recording={recording}
        disabled={disabled || state === "pack"}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          if (recording) {
            stop();
            return;
          }
          if (active.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          void begin();
        }}
        onPointerMove={(e) => {
          const r = active.current;
          if (!inline || !r || !e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          r.cancelOnRelease = outside(e);
          slide(r.cancelOnRelease);
        }}
        onPointerUp={(e) => {
          const r = active.current;
          if (!e.isPrimary || !r || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          if (!r.started) {
            if (inline) stop(true);
            return;
          }
          if (outside(e)) stop(true);
          else if (performance.now() - r.started > 380) stop();
          else if (inline) {
            stop(true);
            say(zh ? "按住久一点，再松开发送" : "Hold longer to send");
          }
        }}
        onPointerCancel={() => stop(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") stop(true);
        }}
        onClick={(e) => {
          if (e.detail === 0) {
            if (recording) stop();
            else void begin();
          }
        }}
      >
        {recording ? <Stop weight="fill" /> : <Microphone weight="fill" />}
        {inline && recording
          ? zh
            ? "按住说话"
            : "Hold to talk"
          : send && recording
            ? (zh ? "松开发送 " : "Release ") + seconds + " / 20 s"
            : recording
              ? (zh ? "松手或再点结束" : "Release or tap to finish") + " · " + seconds + " / 20 s"
              : state === "ask"
                ? zh
                  ? "请允许录音…"
                  : "Allow microphone…"
                : state === "pack"
                  ? zh
                    ? "处理中…"
                    : "Processing…"
                  : send
                    ? zh
                      ? "按住说话"
                      : "Hold to talk"
                    : zh
                      ? "按住说，松手放进信里"
                      : "Hold to add a voice note"}
      </button>
      {inline ? null : state !== "ready" ? (
        <button type="button" className="ny-link" onClick={() => stop(true)}>
          {zh ? "取消录音" : "Cancel"}
        </button>
      ) : send ? null : (
        <small>
          {zh ? "也可点两次开始和结束。每段最长 20 秒。" : "Or tap to start and tap to finish. Up to 20 s."}
        </small>
      )}
      {error && (
        <p role="alert" className="ny-warning">
          {error}
        </p>
      )}
    </div>
  );
}
