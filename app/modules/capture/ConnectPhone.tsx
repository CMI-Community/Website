import { useState } from "react";
import { adminApi, errorMessage, AdminApiError } from "../activities/admin-client";

export function ConnectPhone() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [login, setLogin] = useState(false);

  async function issue() {
    setBusy(true);
    setLogin(false);
    setMessage("");
    try {
      const { token } = await adminApi<{token:string}>("/api/v1/admin/api-keys", {
        method: "POST",
        body: JSON.stringify({
          name: "拾页 · iPhone",
          source: "link-inbox",
          expiresInDays: 7,
          permissions: ["inbox:catalog", "inbox:write"],
          scope: { type: "inbox" },
        }),
      });
      setSecret(token);
      setMessage("已签发。离开本页后无法再查看此密钥。");
    } catch (e) {
      setLogin(e instanceof AdminApiError && (e.code === "RECENT_OTP_REQUIRED" || e.status === 401));
      setMessage(errorMessage(e));
    } finally { setBusy(false); }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setMessage("已复制。到拾页的「空间」中找到 CMI 社区，点「连接后台」，粘贴采集密钥。");
    } catch { setMessage("浏览器禁止访问剪贴板。请点击下方密钥框，全选并复制。"); }
  }

  return <div className="capture-pair">
    {!open ? <button type="button" onClick={() => setOpen(true)}>连接拾页</button> :
      <section aria-label="连接拾页">
        <h2>连接拾页</h2>
        <p>在 iPhone 上打开本页更方便复制。密钥有效期为 7 天，只允许读取目录（含未公开活动标题）和提交素材。随时可在「API 授权」中撤销。</p>
        {!secret && <button className="event-admin__primary" type="button" onClick={issue} disabled={busy || login}>{busy ? "正在签发…" : "生成 7 天采集密钥"}</button>}
        {secret && <><button className="event-admin__primary" type="button" onClick={copy}>复制采集密钥</button>
          <input type="password" autoComplete="off" readOnly aria-label="仅本次可复制的采集密钥" onFocus={e => e.currentTarget.select()} value={secret} /></>}
        {message && <p role="status">{message}</p>}
        {login && <a href="/admin/login">重新用邮箱验证码登录，回到采集箱后再签发</a>}
        <button type="button" disabled={busy} onClick={() => {
          setSecret(""); setMessage(""); setLogin(false); setOpen(false);
        }}>{secret ? "已保存，关闭" : "取消"}</button>
      </section>}
  </div>;
}
