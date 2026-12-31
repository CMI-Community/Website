# CMI Radio

本站首页嵌入同源 /radio/mini，完整播放器为 /radio，两个频道可由 ?ch=talk 与 ?ch=dojo 直达。正式广播 Worker 仅接受 cmi.community 的 HTTPS，独立于主站构建。音频为 AAC-LC 单声道 48 kHz，188 和 187 帧交替。播放清单使用 HLS Packed Audio。

主站和电台按各自回退点独立发布。电台目录内的配置只用于正式电台，使用主项目锁定的 Wrangler。先验证独立服务，再发布主页。预发布使用单独 Worker、路由、凭证和数据。推流 Secret 名为 STUDIO_KEY，只通过受保护的 Secret 配置提供，禁止放入客户端、仓库或地址栏。

网页脚本、样式与 HTML 按文本模块打包。hls.js light 1.6.16 的许可证位于 static/hls.LICENSE.txt。媒体请求禁止缓存。接口只输出临时直播窗口，没有公开录音下载接口。遇到事故应先撤下信号，再按 [ADR 0027](../../docs/adr/0027-community-radio.md) 处理。

原生导播端使用同源 `/radio/studio/api/`。每台设备单独配对。开播请求提交频道、节目资料、授权、`audience: "cmi.community"` 和 `visibility: "public"`。单独补传使用 `visibility: "archive"`。公开频道使用 `live/`，授权彩排使用 `check/`。私有录音和转写使用 LIBRARY、TAPES 与 AI 绑定。运行 `node --test tools/radio/native.test.mjs` 可核对兼容性和访问边界。
