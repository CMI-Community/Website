import { describe, expect, test, vi } from "vitest";
import { countPublicAction } from "../workers/public-counts";
import { publicPage, sourceGroup } from "../app/modules/welcome/public-counts";

const main = "https://cmi.community";
const program = "https://program.cmi.community";
function setup() {
  const run = vi.fn().mockResolvedValue({ success: true });
  const bind = vi.fn().mockReturnValue({ run });
  const limit = vi.fn().mockResolvedValue({ success: true });
  const env = { APP_ENV: "production", DB: { prepare: () => ({ bind }) }, PUBLIC_COUNTS: { limit } };
  const send = async (count: string, headers: Record<string, string> = {}, origin = main, method = "POST") =>
    (await countPublicAction(new Request(origin + "/api/v1/public-counts", {
      method, headers: { origin, "x-cmi-count": count, ...headers },
    }), env as unknown as CloudflareEnv)).status;
  return { env, send, bind, run, limit };
}

describe("public daily counters", () => {
  test("only approved public categories, never full URLs", () => {
    expect(publicPage(new URL(main + "/b/2"))).toBe("article");
    expect(publicPage(new URL(main + "/admin/studio"))).toBeUndefined();
    expect(publicPage(new URL(main + "/contact?topic=partnership&name=private"))).toBe("partnership");
    expect(publicPage(new URL(main + "/contact?topic=anything"))).toBe("contact");
    expect(publicPage(new URL(program + "/"), true)).toBeUndefined();
    expect(publicPage(new URL(program + "/ai-dojo"), true)).toBe("dojo");
    expect(publicPage(new URL(program + "/3D-AI-workshop"), true)).toBe("workshop");
    expect(sourceGroup("")).toBe("unknown");
    expect(sourceGroup("https://www.google.co.th/search?q=test")).toBe("search");
    expect(sourceGroup("https://chatgpt.com/")).toBe("ai");
    expect(sourceGroup("https://chatgpt.com.fake.example/")).toBe("other");
    expect(sourceGroup(main + "/anything")).toBe("internal");
  });
  test("separates test, crawler, staging, main and program and writes only labels", async () => {
    const { env, send, bind } = setup();
    expect(await send("contact|ai|wechat_copy|0|1", { referer: main + "/private", cookie: "secret=value" })).toBe(204);
    expect(bind).toHaveBeenLastCalledWith("production","main","browser","contact","ai","wechat_copy",1);
    expect(await send("dojo|internal|view|1|0", {}, program)).toBe(204);
    expect(bind).toHaveBeenLastCalledWith("production","program","test","dojo","internal","view",0);
    await send("home|unknown|view|0|0", { "user-agent":"Googlebot/2.1" });
    expect(bind).toHaveBeenLastCalledWith("production","main","crawler","home","unknown","view",0);
    env.APP_ENV = "staging";
    expect(await send("home|unknown|view|0|0")).toBe(403);
    expect(await send("home|unknown|view|0|0", { "user-agent":"HeadlessChrome" }, "https://staging.cmi.community")).toBe(204);
    expect(bind).toHaveBeenLastCalledWith("staging","main","test","home","unknown","view",0);
  });
  test("rejects invalid submissions and respects privacy settings", async () => {
    const { send, bind } = setup();
    const view = "home|unknown|view|0|0";
    expect(await send(view, { origin: "https://invalid.example" })).toBe(403);
    expect(await send(view, { "sec-fetch-site":"cross-site" })).toBe(403);
    expect(await send(view, {}, main, "GET")).toBe(405);
    for (const invalid of ["home|unknown|register|0|1","contact|private|view|0|0","home|ai|view|0|0|secret","admin|ai|view|0|0","dojo|ai|view|0|0","home|ai|other|0|0"]) {
      expect(await send(invalid)).toBe(400);
    }
    expect(await send(view, { dnt: "1" })).toBe(204);
    expect(await send(view, { "sec-gpc": "1" })).toBe(204);
    expect(bind).not.toHaveBeenCalled();
  });
  test("local failures do not retry or disclose errors", async () => {
    const { send, run, limit } = setup();
    limit.mockResolvedValueOnce({ success: false });
    expect(await send("home|unknown|view|0|0")).toBe(429);
    expect(run).not.toHaveBeenCalled();
    run.mockRejectedValueOnce(new Error("private detail"));
    expect(await send("home|unknown|view|0|0")).toBe(503);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
