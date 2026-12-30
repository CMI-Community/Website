/// <reference types="google.maps" />
let active: Promise<void> | undefined;
export function googleReady(key: string, en: boolean) {
  if (!active)
    active = new Promise<void>((resolve, reject) => {
      const win = window as Window & { cmiMapsReady?: () => void; gm_authFailure?: () => void };
      const script = document.createElement("script");
      const timer = setTimeout(() => reject(new Error("Maps timeout")), 15000);
      win.cmiMapsReady = () => {
        clearTimeout(timer);
        resolve();
      };
      win.gm_authFailure = () => {
        clearTimeout(timer);
        reject(new Error("Maps configuration"));
      };
      script.async = true;
      script.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Maps unavailable"));
      };
      script.src =
        "https://maps.googleapis.com/maps/api/js?" +
        new URLSearchParams({
          key,
          callback: "cmiMapsReady",
          loading: "async",
          v: "weekly",
          language: en ? "en" : "zh-CN",
          region: "TH",
        });
      document.head.appendChild(script);
    });
  return active;
}
