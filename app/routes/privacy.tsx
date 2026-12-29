export function meta() {
  return [{ title: "隐私说明｜CMI Community" }];
}

export default function Privacy() {
  return (
    <main className="policy-page">
      <p className="system-state__eyebrow">CMI COMMUNITY</p>
      <h1>隐私说明</h1>
      <p>本页是地基版本的最小隐私说明，完整账号与社区功能上线前会继续更新。</p>
      <h2>当前收集</h2>
      <p>海报墙匿名留言使用一个 HttpOnly 随机访客标识，用于识别自己的留言、投票和限制滥用。它不包含姓名或邮箱。</p>
      <h2>公开页面的使用统计</h2>
      <p>为了解哪些入口方便大家参与，我们按天汇总页面浏览、成功复制联系方式、点击聊天和报名链接的次数。点击无法确认消息送达或报名成功。</p>
      <p>浏览器只在当前标签页暂存来源类别，例如搜索或站内链接。统计表不保存个人标识、IP、完整网址、剪贴板、聊天内容或相机画面。启用浏览器的“请勿追踪”或全球隐私控制信号后，页面不主动发送这些统计。</p>
      <h2>受邀账号</h2>
      <p>受邀账号会保存邮箱、验证状态、登录方式、基础资料与权限角色。OAuth 密钥、邮件密钥和部署凭据只保存在 Cloudflare Secret 或 GitHub Environment 中。</p>
      <h2>公开内容</h2>
      <p>公共接口仅提供页面需要的已发布内容。草稿、内部判断、授权状态、本地路径和哈希不会进入公共接口。</p>
    </main>
  );
}
