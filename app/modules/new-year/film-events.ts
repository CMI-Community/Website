import { videoUrl } from "./live-model";

// Frames are only mounted after a visitor chooses a film.
export function playerUrl(id: string, origin: string, playlist: boolean) {
  const url = new URL(videoUrl(id, true));
  if (playlist) {
    url.searchParams.set("autoplay", "1");
    if (!id.startsWith("BV")) {
      url.searchParams.set("enablejsapi", "1");
      url.searchParams.set("playsinline", "1");
      url.searchParams.set("origin", origin);
    }
  }
  return url.href;
}

// Called only after the sender's frame window AND exact origin match the current player.
export function filmEnded(id: string, raw: unknown): boolean {
  const bili = id.startsWith("BV");
  let event = raw;
  if (typeof raw === "string") {
    if (bili && raw === "bilibili:player:ended") return true;
    try {
      event = JSON.parse(raw);
    } catch {
      return false;
    }
  }
  if (!event || typeof event !== "object") return false;
  const data = event as { event?: string; info?: unknown; type?: string; bvid?: string };
  if (bili)
    return (
      (!data.bvid || data.bvid === id) &&
      (data.type === "ended" || data.event === "ended" || data.type === "video_ended")
    );
  if (data.event === "onStateChange") return data.info === 0;
  if (data.event !== "infoDelivery" || !data.info || typeof data.info !== "object") return false;
  const info = data.info as { playerState?: number; videoData?: { video_id?: string } };
  return info.playerState === 0 && (!info.videoData?.video_id || info.videoData.video_id === id);
}
