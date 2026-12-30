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
      <h2>社区地图</h2>
      <p>地点点赞和留言无需登录。服务器用网络地址生成专用摘要，同一公网地址对每个地点只记一次喜欢。共用网络的访客可能共用一票。地点表不保存原始 IP。留言限频使用独立摘要，过期后随新留言逐步清理。</p>
      <p>署名可留空，文字、填写的署名和留言时间会公开展示，请勿填写联系方式或其他私人信息。管理员可隐藏不适宜的留言。地点的公开检索词不用于识别个人。</p>
      <p>地图缩略图和导航由 Google 提供。打开地图视图时，浏览器会加载 OpenStreetMap 底图。选择 Google 地图或展开商家资料后，会连接 Google。适用的条款见
        <a href="https://www.google.com/help/terms_maps/">Google 地图条款</a>、
        <a href="https://policies.google.com/privacy">Google 隐私政策</a>和
        <a href="https://osmfoundation.org/wiki/Privacy_Policy">OpenStreetMap 隐私政策</a>。本站不会申请设备位置。</p>
      <h2>受邀账号</h2>
      <p>受邀账号会保存邮箱、验证状态、登录方式、基础资料与权限角色。OAuth 密钥、邮件密钥和部署凭据只保存在 Cloudflare Secret 或 GitHub Environment 中。</p>
      <h2>公开内容</h2>
      <p>公共接口仅提供页面需要的已发布内容。草稿、内部判断、授权状态、本地路径和哈希不会进入公共接口。</p>
    </main>
  );
}
