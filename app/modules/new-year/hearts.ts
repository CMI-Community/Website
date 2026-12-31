// The button reacts immediately. Send at most one batch per second while
// pressed repeatedly. Pending receipts survive reconnection and same-tab navigation.
type Batch = { type: "cheer"; receipt: string; count: number };
const key = "cmi-nye-2026:pending-hearts";
export function createHearts() {
  let confirmed = 0,
    queued = 0,
    sending: Batch | undefined,
    channel: WebSocket | null = null;
  let timer = 0,
    cooldown = 0,
    loaded = false;
  const listeners = new Set<() => void>();
  function notify() {
    for (const f of listeners) f();
  }
  function save() {
    try {
      if (!sending && !queued) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({ queued, sending }));
    } catch {
      /* tab-only in private browsing */
    }
    notify();
  }
  function flush() {
    clearTimeout(timer);
    if (!channel || channel.readyState !== WebSocket.OPEN || sending || !queued) return;
    const defer = cooldown - Date.now();
    if (defer > 0) {
      timer = window.setTimeout(flush, defer);
      return;
    }
    const count = Math.min(queued, 100);
    queued -= count;
    sending = { type: "cheer", receipt: crypto.randomUUID(), count };
    save();
    transmit();
  }
  function transmit() {
    if (!sending || !channel) return;
    cooldown = Date.now() + 1000;
    channel.send(JSON.stringify(sending));
    const socket = channel;
    timer = window.setTimeout(() => {
      if (sending && socket === channel) socket.close();
    }, 12000);
  }
  function load() {
    if (loaded) return;
    loaded = true;
    try {
      const prev = JSON.parse(sessionStorage.getItem(key) || "{}");
      if (Number.isSafeInteger(prev.queued) && prev.queued > 0) queued = prev.queued;
      if (
        prev.sending?.type === "cheer" &&
        typeof prev.sending.receipt === "string" &&
        /^[a-f0-9-]{36}$/.test(prev.sending.receipt) &&
        Number.isInteger(prev.sending.count) &&
        prev.sending.count > 0 &&
        prev.sending.count <= 100
      )
        sending = prev.sending;
    } catch {
      /* storage unavailable */
    }
  }
  return {
    subscribe(callback: () => void) {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
    value: () => confirmed + queued + (sending?.count ?? 0),
    tap() {
      load();
      queued++;
      save();
      if (!sending) flush();
    },
    open(socket: WebSocket, total: number) {
      load();
      channel = socket;
      confirmed = total || 0;
      if (sending) transmit();
      else flush();
      notify();
    },
    received(total: number, receipt?: string) {
      confirmed = Math.max(confirmed, total);
      if (sending && sending.receipt === receipt) {
        clearTimeout(timer);
        sending = undefined;
        save();
        flush();
      } else notify();
    },
    close() {
      clearTimeout(timer);
      channel = null;
    },
  };
}
