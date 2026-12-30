import { call } from "./board";
import { track } from "./participation-log";
const pending = new Set<string>();
const receiptKey = "nye26-roast-";
function receipts() {
  const list = new Set(pending);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(receiptKey)) list.add(k.slice(receiptKey.length));
    }
  } catch {
    /* storage unavailable */
  }
  return list;
}
let sending = false;
export async function sync() {
  if (sending || !navigator.onLine) return;
  sending = true;
  try {
    for (const receipt of receipts()) {
      if (!/^[a-f0-9-]{36}$/.test(receipt)) continue;
      const { roasts } = await call<{ roasts: number }>("/roast", false, { receipt });
      pending.delete(receipt);
      try {
        localStorage.removeItem(receiptKey + receipt);
      } catch {
        /* session only */
      }
      window.dispatchEvent(new CustomEvent<number>("nye:roasted", { detail: roasts }));
    }
  } catch {
    /* Retry over the next connection with the same receipts. */
  } finally {
    sending = false;
  }
}
export function save(open: boolean) {
  const receipt = crypto.randomUUID();
  track("roast:" + receipt, { kind: "roast" });
  if (!open) return;
  pending.add(receipt);
  try {
    localStorage.setItem(receiptKey + receipt, "1");
  } catch {
    /* session only */
  }
  void sync();
}
export function SweetStick() {
  return (
    <svg aria-hidden="true" viewBox="0 0 96 54">
      <path d="M6 8 90 50" stroke="#7b3b26" strokeWidth="6" strokeLinecap="round" />
      <path d="M5 7 90 49" stroke="#ffc160" strokeWidth="3" strokeLinecap="round" />
      {["#ffa2b2", "#ffefb2", "#73cec2"].map((fill, i) => (
        <g key={fill} transform={"translate(" + (21 + i * 20) + " " + (14 + i * 10) + ") rotate(26)"}>
          <rect x="-11" y="-12" width="22" height="25" rx="6" fill="#a55b52" />
          <rect x="-11" y="-13" width="22" height="24" rx="6" fill={fill} />
          <path d="M-7-7q0-4 11-3" fill="none" stroke="#fff7dc" strokeLinecap="round" strokeWidth="3" />
        </g>
      ))}
      <path
        fill="#fff1b4"
        d="M74 3q0 10 8 10-8 0-8 11 0-11-8-11 8 0 8-10M15 35q0 6 6 6-6 0-6 7 0-7-6-7 6 0 6-6"
      />
    </svg>
  );
}
