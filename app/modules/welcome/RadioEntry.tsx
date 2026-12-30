import { useEffect, useRef, useState } from "react";

// This iframe is supplied by the independent /radio route on the current origin.
// A missing route, an idle channel or a stale frame must take up no space.
export function RadioEntry({ zh }: { zh: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    let expiry = 0;
    const listen = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow ||
        event.data?.type !== "cmi-radio-size" || ![0, 80, 150].includes(event.data.height)) return;
      window.clearTimeout(expiry);
      setHeight(event.data.height);
      expiry = window.setTimeout(() => setHeight(0), 16000);
    };
    window.addEventListener("message", listen);
    return () => {
      window.removeEventListener("message", listen);
      window.clearTimeout(expiry);
    };
  }, []);
  return <iframe ref={frame} title={zh ? "清迈社区电台" : "CMI Radio"}
    src={zh ? "/radio/mini?lang=zh" : "/radio/mini?lang=en"}
    style={{ display: height ? "block" : "none", width: "100%", border: 0, height, marginTop: 16 }}
  />;
}
