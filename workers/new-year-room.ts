import { DurableObject } from "cloudflare:workers";
import { ChatStore } from "./new-year-chat";
import type { Change, RoomEvent } from "../app/modules/new-year/room";

type Session = { owner: string; since: number; count: number };

// One hibernating room per event. Only connection metadata is attached to
// a socket. Each new instance opens the same private SQLite conversation.
export class NewYearRoom extends DurableObject<CloudflareEnv> {
  private chat = new ChatStore(this.ctx.storage.sql);
  fetch(request: Request) {
    const owner = request.headers.get("X-Room-Owner");
    if (!owner || request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response(null, { status: 400 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ owner, since: Date.now(), count: 0 } satisfies Session);
    this.emit(server, { type: "seed", ...this.chat.page(owner) });
    return new Response(null, { status: 101, webSocket: client });
  }
  private emit(socket: WebSocket, event: RoomEvent) {
    try {
      socket.send(JSON.stringify(event));
    } catch {
      socket.close(1011, "Reconnect");
    }
  }
  private broadcast(event: RoomEvent, except?: WebSocket) {
    const raw = JSON.stringify(event);
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === except) continue;
      try {
        socket.send(raw);
      } catch {
        /* disconnected mid-broadcast */
      }
    }
  }
  changed(area: Change) {
    this.broadcast({ type: "changed", area });
  }
  page(owner: string, before: number) {
    return this.chat.page(owner, before, 100);
  }
  credits() {
    return this.chat.credits();
  }
  withdraw(id: number, owner: string, admin: boolean) {
    if (!this.ctx.storage.transactionSync(() => this.chat.remove(id, owner, admin))) return false;
    this.broadcast({ type: "withdraw", id, total: this.chat.total() });
    return true;
  }
  webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > 4096) {
      ws.close(1009, "Too large");
      return;
    }
    const now = Date.now(),
      s = ws.deserializeAttachment() as Session;
    if (now - s.since >= 60_000) {
      s.count = 0;
      s.since = now;
    }
    if (++s.count > 24) {
      this.emit(ws, { type: "error", message: "先歇一会儿，稍后再发。" });
      return;
    }
    ws.serializeAttachment(s);
    const note = this.ctx.storage.transactionSync(() => this.chat.send(raw, s.owner, now));
    if (!note) {
      this.emit(ws, { type: "error", message: "请检查活动时间、文字和话题。" });
      return;
    }
    const total = this.chat.total();
    this.emit(ws, { type: "post", row: { ...note.row, mine: 1 }, receipt: note.receipt, total });
    if (!note.duplicate) this.broadcast({ type: "post", row: note.row, total }, ws);
  }
  webSocketClose(ws: WebSocket) {
    ws.close(1000, "Closing");
  }
  webSocketError(ws: WebSocket) {
    ws.close(1011, "Reconnect");
  }
}
