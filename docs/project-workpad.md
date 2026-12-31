# CMI 官网 Project Workpad

Last updated: 2026-12-31 05:45 Asia/Bangkok

这是本项目唯一动态工作台。它只保存可操作的当前状态和链接，不复制 Issue、PR、日志或聊天全文。

## Now — 跨年现场版

- [官网 #63](https://github.com/CMI-Community/Website/issues/63) · [ADR 0028](./adr/0028-new-year-live.md) · [跨年现场](../app/modules/new-year/Hall.tsx) · [互动接口](../workers/new-year.ts)。基于 v0.17.0，准备按清迈时间在 12 月 31 日全天使用。现场及线上投稿均直接上墙，现场码可协作勾选他人的采购。[跨年邮局](../app/modules/new-year/PostOffice.tsx) 默认私存，支持下载信纸图片、确认公开和撤回。相册可补记拍摄时间。
- 首页整幅烟花插画与金色入场券共用一个庆典入口。专页问候「2026，感谢有你」，两册漫画留在首屏。更新邀请函开场、分享标题及大屏日程，保留报名图。七段日程可切换清迈和北京时间。清迈 18:00 聚餐、19:00 全站广播、19:30 围炉夜话与篝火故事会。
- 文字弹幕经 WebSocket 发送到 [活动房间](../workers/new-year-room.ts)，使用休眠接口与房间自带 SQLite 保存，避开 D1 读写。发言者可撤回，管理员可以导出完整公开时间线。照片和 Logo 在浏览器端压至 500 KB 以内。
- [庆典开屏](../app/modules/new-year/Celebration.tsx)常驻公开二维码。十屏可以分享，使用同一组 [品牌与时钟](../app/modules/new-year/Stage.tsx)。庆典首页、开屏与篝火共享连续点赞总数。清迈午夜切换双语迎新和正计时。新增年初数字游民大会、野火计划、NOMADAY Market 与食天然四组回忆。年度片单收到结束通知才切换，哔哩哔哩可能需手动点「下一部」。
- 夜聊保留六个主话题和十八个追问。[随机题库](../app/modules/new-year/fireside-deck.ts)新增 50 道中英双语问题，配 150 个专属追问。每个标签页抽完一轮再重复，题号用于现场同步、弹幕和录播对时。
- 篝火新增[烤棉花糖](../app/modules/new-year/Roast.tsx)和[手绘年度关键词](../app/modules/new-year/KeywordWall.tsx)。本机糖盘和全场糖盘分别统计金黄与焦串，逐串记录过程，重试去重。手机、平板和投屏可进入沉浸模式，仅保留糖串与可关闭的弹幕。
- VERIFIED 原文时间点、两册漫画入口与七条视频的来源。预发布和正式站按 [0017](../migrations/0017_new_year_2026.sql)、[0018](../migrations/0018_new_year_collections.sql) 和 [0019](../migrations/0019_new_year_fire.sql) 和 [0020](../migrations/0020_new_year_keepsakes.sql)、[0021](../migrations/0021_new_year_skewers.sql) 迁移。新增 [幸福瞬间与 Logo 创作](../app/modules/new-year/CollectionPage.tsx)，两处创作入口投稿到同一专题墙，修正首页湖面和帽尖裁切。UNKNOWN 实体投屏、微信扫码和真实直播。发布状态以版本记录为准。

- VERIFIED 隔离环境以测试音频演练现场语音、弹幕直发、年度关键词同步、录播与转写对照、两个时钟和个人分享图。[像素篝火](../app/modules/new-year/PixelCamp.tsx) 支持原地烤糖、按住说话、弹幕和独立木柴声。院子频道直播自动收听，受限时点按启动。公屏汇总公开投稿，按贡献续火，可在飘散与历史列表间切换。原始录播和私人信件不上行。共同名单仅统计公开署名和匿名浏览器，不能推断真实独立人数。

## Snapshot — CMI Radio

- VERIFIED [v0.17.0](./releases/v0.17.0.md) · [收听页](https://cmi.community/radio) · [发布记录](https://github.com/CMI-Community/Website/releases/tag/v0.17.0) · [主站 #122](https://github.com/CMI-Community/Website/pull/122) · [电台 ADR](./adr/0027-community-radio.md)。双频道、首页与本机转写已验收。长期录音与转写只在导播设备保存。

## Snapshot — 2026 跨年特辑

- VERIFIED [v0.16.1](./releases/v0.16.1.md) · [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [主站 #121](https://github.com/CMI-Community/Website/pull/121) · [正式部署 8950357378](https://github.com/CMI-Community/Website/actions/runs/52682906313/job/163041070159)。中英文节日首页和[跨年专页](https://cmi.community/new-year/2026)随 `eb27eef` 一起上线，含 14 张配图和两册 39 页漫画。无数据库变更，回退点为 v0.16.0。
- VERIFIED [节日时段](../app/modules/new-year/season.ts)按清迈时间在元旦零点切换祝福，1 月 2 日零点恢复原首页，专页继续保留。[素材检查](../tests/new-year.test.ts) · [阅读流程](../tests/e2e/welcome-tests.ts)。正式站双语桌面与手机尺寸点击验证通过，61 个静态文件逐一核对。UNKNOWN 实体手机、微信和实际入群。全站归档见 [GitHub Release](https://github.com/CMI-Community/Website/releases/tag/v0.16.1)。

## Snapshot — 社区地图与独立地点

- VERIFIED [v0.16.0](./releases/v0.16.0.md) · [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [主站 #119](https://github.com/CMI-Community/Website/pull/119) · [正式部署 8949396505](https://github.com/CMI-Community/Website/actions/runs/52674550584)。生产运行提交 `389de54`。0014 至 0016 已应用，保留 133 个地点，CMI Studio 关联 22 条活动。回退点为 v0.15.2。
- [地点管理](https://cmi.community/admin/places) · [ADR 0026](./adr/0026-community-places.md) · [地点验证](../tests/places.test.ts) · [浏览器回归](../tests/e2e/community-content.spec.ts)。推荐理由和初遇时间交由社区编辑填写。88 个参考位置中 85 个来自开放数据匹配，另 45 个地点坐标待核。
- UNKNOWN 实体手机、社交应用抓取和正式管理员写入未实测。嵌入 Google 地图、实时商家详情和后台模型需要单独配置。全站截图与本机接收结果见 [GitHub Release](https://github.com/CMI-Community/Website/releases/tag/v0.16.0)。

## Snapshot — 活动图片加载与联系统计

- VERIFIED [v0.15.2](./releases/v0.15.2.md) · [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [主站 #117](https://github.com/CMI-Community/Website/pull/117) · [部署 8933496710](https://github.com/CMI-Community/Website/actions/runs/52543839772)。主站和两条独立活动链接已发布并复核。未上线聚合入口。
- [ADR 0025](./adr/0025-public-counts.md) · [只读汇总](../scripts/public-counts-report.sql) · [隐私说明](https://cmi.community/privacy)。按站点和流量类型分开看，联系浏览和报名点击均不表示报名完成。
- UNKNOWN 实体手机和微信内置浏览器仍待复核。

## Snapshot — 首页跨年倒计时

- VERIFIED [v0.15.1](./releases/v0.15.1.md) · [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [合入 #114](https://github.com/CMI-Community/Website/pull/114) · [版本截图](https://cmi.community/versions#release-d8885342443)。中英文首页口号下方显示「2023 至 2026」和剩余天、小时、分钟。访客设备时区不可用时按清迈时间计算。
- [浏览器验证](../tests/e2e/welcome-tests.ts)覆盖末分钟和清迈回退。当地进入 2027 年时[计时行](../app/modules/welcome/NewYearCountdown.tsx)自动收起。

## Now — 私有素材归类与编辑中心

- [任务 #50](https://github.com/CMI-Community/Website/issues/50) · [ADR 0024](./adr/0024-studio-library.md)。手机采集箱实测收件和预览通过。编辑中心与多重归类在独立分支验证，部署以正式发布记录为准。

- VERIFIED 官网候选版已支持从采集箱、活动、照片、栏目和博客选择素材，公众号原文与官网页面分开引用。本地合成账号已验证私有图文插入、保存、重新打开与匿名访问限制。UNKNOWN 真实管理员线上验收。未部署此变更。

## 拾页与私有采集箱

- VERIFIED [v0.13.0](./releases/v0.13.0.md) 已部署。后台按所有者展示完整剪藏。手机首次配对和验收状态见发布记录。

## Snapshot — 玻璃拍照已上线

- VERIFIED [v0.14.0 发布记录](./releases/v0.14.0.md) · [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [合入 #111](https://github.com/CMI-Community/Website/pull/111) · [正式部署](https://github.com/CMI-Community/Website/actions/runs/52132215074)。运行提交 `4f22a84` 包含上一版 #110 的采集箱更新。
- [官网](https://cmi.community/?lang=zh) 点 cosplay，从读诗页或画室进入拍照。无需启用镜头即可定格。前置只显示光影与轮廓，后置景色限定在玻璃内。普通作品导出和作品墙不含摄像头输入。[实验 005](./experiments/EXP-2026-005-glass-camera.md) · [ADR 0023](./adr/0023-local-glass-camera.md)。
- VERIFIED 正式站 WebKit 模拟前置、轻量跟随和后置取景，核对完整画面、透明标志和相机停止。UNKNOWN 真机授权、弱光跟随与系统相册保存体验。
- 已排队，未实现。[一键换装 #108](https://github.com/CMI-Community/Website/issues/108) · [全屏展示 #109](https://github.com/CMI-Community/Website/issues/109)。

## Snapshot — 玻璃位置和入口

- VERIFIED [v0.12.1 正式发布](./releases/v0.12.1.md) · [官网版本记录](https://cmi.community/versions#release-d8880613591) · [浏览器回归用例](../tests/e2e/welcome-tests.ts)。中英文首页统一从 cosplay 进入读诗和画室，移动端入口在玻璃下方。
- VERIFIED 电脑、手机与 iPad 横竖四种模拟尺寸重复进入时，画布回到相同落点并保留创作。UNKNOWN 真机倾斜手感与 Apple Pencil 延迟。

## Snapshot — 玻璃里的诗与画

- VERIFIED [v0.12.0 正式发布](./releases/v0.12.0.md) · [官网版本记录](https://cmi.community/versions#release-d8879828209) · [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [ADR 0021](./adr/0021-glass-community.md) · [阅读与创作实验](./experiments/EXP-2026-004-glass-poem.md)。首页支持读诗、染色、绘画、触控笔、白色提亮、局部橡皮、擦拭进度和移动端倾斜感光。访客可以选取 410 种图案的四种画风，发布作品或道具，浏览作品墙和投票。
- VERIFIED 中英文官网使用同一版资源。线上一句话搭配使用图库和近期共享素材。未配置独立模型密钥，未启用云端新品生成。UNKNOWN 真机倾斜灵敏度、不同设备的 Apple Pencil 手感与长期滥用情况。回滚时保留 0010 的表和用户创作。

## Snapshot — 手机首页性能

- VERIFIED [v0.11.1 正式发布](./releases/v0.11.1.md) · [版本记录](https://cmi.community/versions#release-d8860823949) · [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [ADR 0020](./adr/0020-home-museum-loading.md)。活动海报支持纵向滑动。玻璃首帧、展馆分批加载、点开和关闭海报已在正式站复测。保留 v0.11.0 回滚点。
- OBSERVED Chromium 和 WebKit 触屏模拟各往返四次，未观察到意外重载。UNKNOWN 实体 iPhone 在系统内存压力下的表现。若有复现，记录设备系统版本、浏览器版本和触发位置。

## Snapshot — 版本记录

- VERIFIED [v0.10.0 正式发布](./releases/v0.10.0.md) · [官网时间线](https://cmi.community/versions#release-d8835277622)。部署 `8835277622` 自动完成 275 个画面、470 张原图。新增的 243 张公开预览经回读校验，32 个系列、5 篇文章和 34 个活动详情均有桌面与手机截图。
- [任务 #50](https://github.com/CMI-Community/Website/issues/50) · [ADR 0019](./adr/0019-public-version-history.md) · [操作说明](./operations/release-snapshots.md)。首页页脚新增[版本记录](../app/routes/versions.tsx)。按版本、页面、设备和改动检索。VERIFIED v0.9.6 归档含 32 个系列、5 篇文章、34 个活动详情。导入的 24 版中 11 版有实拍，v0.8.0 标记为重建，其余保留更新文字。
- [采集清单](../scripts/release-snapshots/catalogue.mjs)按公开列表扩展。[发布器](../scripts/release-snapshots/publish.mjs)先归档加密原件，再上传筛选后的预览，按部署追加版本说明。正式发布时检查截图、记录和本机接收三个结果。候选验证与生产结果分开记录。

## Snapshot — 站内层级与阅读体验

- VERIFIED [v0.9.5 正式发布与截图](./releases/v0.9.5.md) · [任务 #63](https://github.com/CMI-Community/Website/issues/63) · 博客和工具目录共用首页字体与留白。官网新增 /tools，旧网址沿用同一数据和版式。保留系列的定制内容和栏目子导航。
- [页面层级](../app/modules/welcome/Trail.tsx)提供稳定的上级入口。[返回与弹窗](../app/modules/welcome/interaction.ts)统一站内浏览、直接打开和关闭弹窗时的行为。三个站点均已发布。[弹窗回退 v0.9.6 已修复](./releases/v0.9.6.md)。

## Validation — 弹窗与站内返回

- [任务 #63](https://github.com/CMI-Community/Website/issues/63) · 浏览器回退或 Escape 关闭弹窗后，页面曾额外请求一次当前路由数据，可能覆盖紧接着的活动定位。[回归用例](../tests/e2e/welcome-tests.ts)同时检查弹窗关闭、焦点、活动定位和路由请求。VERIFIED 本机、预发布和正式站各 8 次弹窗关闭均无重新加载，活动标题保持可见。独立站仍由原有应用处理自身路由。

## Snapshot — 玻璃首页

- VERIFIED [发布记录与双端截图 v0.9.6-glass](./releases/v0.9.6-glass.md) · [首页 #89](https://github.com/CMI-Community/Website/pull/89) · [任务 #63](https://github.com/CMI-Community/Website/issues/63)。部署 8818047222 使用单行斜体标题、正面透明模型和同形光纹蒙版。保留原有联系入口和子页导航。

## Snapshot — 正式版本视觉档案

- [发布链路 #50](https://github.com/CMI-Community/Website/issues/50) · [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [ADR 0018](./adr/0018-release-snapshots.md)。生产发布成功后独立采集官网公开画面。检查归档任务和本机校验结果，补拍只运行独立截图工作流，不重复部署。
- [归档与恢复说明](./operations/release-snapshots.md)。发布记录仍以实际运行提交为准。官网、栏目和工具分别维护，附带的独立入口截图只代表拍摄当刻。

## Snapshot — 官网导航和首页字标

- VERIFIED [v0.9.4 发布记录和截图](./releases/v0.9.4.md) · [任务 #63](https://github.com/CMI-Community/Website/issues/63) · [统一导航](https://github.com/CMI-Community/Website/pull/83) · [首击修复](https://github.com/CMI-Community/Website/pull/84)。官网、栏目和工具站均已发布。首页使用同一字体的两种字重，突出 CMI。
- VERIFIED 公开系列 32 个、博客文章 5 篇及全部定制栏目入口均已回读。中英文切换保留阅读位置的锚点与分页，文章翻译继续手动触发。主菜单在脚本加载前即可展开。
- [导航组件](../app/modules/welcome/Navigation.tsx) 是主导航的统一来源。修改后按[独立站说明](../tools/community-tools/README.md)导出并同步更新工具目录和栏目站，保留本地子导航。

## Snapshot — 市集访客入口

- [地图 #63](../app/routes/map.tsx) · 慢网下，地点列表和路线先可用，搜索框与分类等脚本就绪再启用，避免漏掉首次输入。

- VERIFIED [v0.11.0 正式站与截图](./releases/v0.11.0.md) · [社区地图](https://cmi.community/map) · [#99](https://github.com/CMI-Community/Website/pull/99)。已核对中英文入口、图片、逐项导航地址与 Google 地图原清单。

- [首页 #63](https://github.com/CMI-Community/Website/issues/63) · [社区地图](../app/routes/map.tsx)。中英文首页的黄色入口与主导航进入站内 /map，Google 地图原清单在列表页顶部，收藏由访客在 Google 地图内完成。前版见 [v0.10.1](./releases/v0.10.1.md)。
- OBSERVED [清单快照](../app/modules/places/places.json) 按 2026-12-25 原序收录 133 项，132 项有地点 ID，1 项用原始坐标。130 张缩略图引用 Google 的公开图片，另 3 项以自绘定位图和坐标展示。分类由本站整理。增补条目时更新快照并核对缩略图、导航与中英回归测试，不自动同步，不收集访客位置。

- VERIFIED [正式发布 v0.9.3](./releases/v0.9.3.md) · [任务 #63](https://github.com/CMI-Community/Website/issues/63)。首页和站内栏目增加[联系我们](https://cmi.community/contact?lang=zh)与[微信加群](https://cmi.community/contact?lang=zh&topic=group)，保留八个原渠道。合作须知补充英文版和双语咨询入口。打印平台开放前从业务菜单进入询价页。
- VERIFIED [正式发布 v0.9.2](./releases/v0.9.2.md) 的首屏有八个联系方式，含 LINE 群和 WhatsApp。微信只显示提前加载的公众号二维码。全部系列在栏目下拉中，首页合作须知在页脚。访客可以从近期活动往下滚动浏览两座展馆。
- VERIFIED [正式发布 v0.9.1](./releases/v0.9.1.md) 的中英文首页、栏目与市集页直接打开[工坊礼物区](https://program.cmi.community/3D-AI-workshop#gifts)和[浮世绘图录](https://tool.cmi.community/ukiyo-e/)。业务菜单使用相同图录地址。原有两个栏目书签仅作跳转，AI 道场档案不变。
- VERIFIED [正式发布 v0.9.0](./releases/v0.9.0.md) · [任务 #63](https://github.com/CMI-Community/Website/issues/63) · [EXP-2026-001](./experiments/EXP-2026-001-market-entry.md)。沿用官网根路径，按社区介绍、七个栏目、近期活动、照片馆、海报馆的顺序展示。保留两个展馆的旧锚点。
- OBSERVED 浮世绘图录中英文可访问。打印平台域名暂未解析，菜单先提供微信和 WhatsApp 询价。名片实际指向另一站的英文报名区，本站发布不改变该站。
- VERIFIED 公开海报快照按图片去重共 58 张。空想食堂和食天然各只收录四张已核对的海报。后续补图维护 [栏目选择逻辑](../app/modules/welcome/catalog.ts)。
- VERIFIED 正式站 390px 与 1440px 的同页跳转、活动海报、533 张照片与海报墙已回读。服务配置、活动和数据库结构沿用现有版本。

## Snapshot — 照片管理

- CANDIDATE：[任务 #71](https://github.com/CMI-Community/Website/issues/71) · [草稿 PR #72](https://github.com/CMI-Community/Website/pull/72)，批量预览、压缩和逐图编辑，附独立授权的[图库接口](./api-photos-v1.md)。[ADR 0017](./adr/0017-photo-uploads-and-integrations.md)
- VERIFIED：离线 SQLite 和模拟对象存储下 130 项通过，覆盖外部客户端和后台交叉读写。OBSERVED：本机禁止监听回环地址，Miniflare 与浏览器联调待 CI 复核。
- OBSERVED：[首次 CI](https://github.com/CMI-Community/Website/actions/runs/50464994041) 在依赖审计停止。更新 React Router 与开发工具至 8.5.5，Vite 至 8.3.7，保留原审计和测试要求。
- PENDING：草稿分支。上线前需演练 0009、私有图片与旧链接回读、权限撤销和恢复流程。未发布，未签发任何线上密钥。

## Snapshot — 官网 Blog

- SHIPPED：[正式 Blog](https://cmi.community/blog) 已随 v0.7.0 发布。包含编辑、图文粘贴、独立署名、系列／活动／照片关联及中英全文翻译。[发布与回滚记录](./releases/v0.7.0.md)
- VERIFIED：正式版本运行 `36c91091851fab3a63d2e52d284dcec3f082f0db`，D1 `0007_add_blog.sql` 已应用，翻译密钥已绑定。三个视口的公开导航、空列表和后台登录入口均通过验收。预发布用三图长文验证双向真实翻译、图片与图注、缓存和下架。
- CANDIDATE：单列图文横卡、独立封面和头图、永久短地址。通过本地迁移和自动检查，待浏览器与预发布验收。[ADR 0016](./adr/0016-blog-images-and-permalinks.md)
- PENDING：公众号链接导入留在预发布。两篇真实文章验收通过后再开放，其中一篇需为多图长文。[Issue #65](https://github.com/CMI-Community/Website/issues/65) · [ADR 0015](./adr/0015-blog-publishing.md)

## Snapshot — 2026-11-18 v0.6.0 正式上线

- SHIPPED：[#61](https://github.com/CMI-Community/Website/pull/61) 合并，受保护 [production Workflow 44186050000](https://github.com/CMI-Community/Website/actions/runs/44186050000) 成功；运行源码 `d693e70bc55055c703b4c92732e440540e2d334d`，Worker `7a7446b2-35fa-4af5-9f08-d1e8758b1553`。[发布及回滚记录](./releases/v0.6.0.md)。
- VERIFIED：正式站默认未来到过去、同步向上；时间正序、随机／重新打乱、实际像素色谱及差速切换可用。三个视口中 209 张真实公开海报色彩分析全部成功，0 page errors／横向溢出；资源哈希与候选 staging 相同。
- VERIFIED：本地 check 117 单元及 32 表迁移检查、完整本地 E2E 37 passed / 3 skipped、staging 与 production 远端各 23 passed / 5 skipped；production audit 0，原门禁保留。
- CORRECTED：production 首轮旧种子测试与现有活动／投票不符；验收改为当前公开接口与 UI 的逐项核对，完整生产重跑通过；本轮无业务写入。
- 界面归档：baseline 440 captured；最终候选 518 captured / 2 not_applicable / 0 缺口；production 18/18 实际公开只读图，均目视复核。公开生产补充不宣称真实后台 OTP 验收。
- 无数据库／媒体迁移、Secret 或环境保护变更；旧 Worker `9c0c7d50-8381-49ca-bedb-3c4731d080f5` 保留。色谱近似及 picomatch 本地 fork 后续维护条件见 ADR 0014。后续文档／测试提交不作为生产 SHA。

## Snapshot — 2026-11-18 四种海报排序与发布准备

- 维护者已授权增加随机／实际像素色谱排序、处理截图与依赖后按流程上线；延续 [Issue #60](https://github.com/CMI-Community/Website/issues/60)、[PR #61](https://github.com/CMI-Community/Website/pull/61) 与 [ADR 0014](./adr/0014-poster-spectrum-and-local-glob-safeguard.md)。
- 本地实现：默认时间倒序与同步向上，另有时间正序、随机（可重新打乱）及色谱排序；排序和滚动方式独立。实际像素按需分析、会话缓存、进度／失败重试；历史图片仅经发布白名单的同域只读入口分析。
- VERIFIED：生产海报构建仍为 v0.5.0 的同一资源 SHA-256，原 440/440 baseline 可复用；当前源码没有原生排序下拉框，四种按钮为真实新版 UI，旧未发布候选的缺图历史保留。
- VERIFIED：本地完整 check、117 单元及 32 表迁移检查通过；带攻击进程硬超时的本地 picomatch 修补通过，全部传递副本已替换，`npm audit --omit=dev` 为 0，原审计门禁保留。完整本地 E2E 37 passed / 3 skipped；[required CI](https://github.com/CMI-Community/Website/actions/runs/44178894225) 全绿。新候选 518 captured / 2 not_applicable，共 520 项，0 缺口，已完整目视复核封存。[候选记录](./releases/2026-11-18-event-wall-spectrum-candidate.md)。
- OBSERVED：首轮 E2E 两端新增排序流程通过；旧手机图片浏览用例在指针自动滚动前记录位置导致 205px 测量差，已改为在真实 pointerdown 记录开窗位置，再核验关闭后恢复。
- 发布边界：尚未合并／正式部署；已从通过 CI 的候选触发 staging Workflow，等待真实公开素材验收。没有生产数据、媒体或权限写入，正式发布继续使用受保护 production Environment。

## Snapshot — 2026-11-18 活动排序与同步滚动（本地候选）

- Issue：[#60](https://github.com/CMI-Community/Website/issues/60)，T3；[ADR 0013](./adr/0013-event-museum-time-order-and-motion.md)。
- 审查：[Draft PR #61](https://github.com/CMI-Community/Website/pull/61)，未合并。
- 本地实现：首页 Event Museum 与完整海报档案默认按活动时间倒序、同步向上滚动；设置中可独立切换时间正序与差速滚动，保留方向、流速、暂停和详情。
- VERIFIED：同步轨道中的海报具有相同位移；已发布未来活动进入海报墙，近期时间线继续按原状态规则呈现。缺少可靠活动日期的旧海报回退发布日期，补录占位不冒充真实举办时间。
- VERIFIED：完整 `npm run check` 通过，111 单元、32 表迁移检查、构建与 staging dry-run；完整本地 E2E 35 passed / 3 skipped，含桌面与手机排序、同速位移、暂停、方向和减少动态效果。跳过项为手机端去重的元数据、PNG 导出与共享 D1 流程；三项在桌面均已执行通过。
- 界面证据：当前线上组件与基线构建逐字节一致；修改前 440/440 状态已封存并目视检查。候选 488/490 状态已捕获，2 项原生排序菜单截图因系统捕获失败明确 blocked；不宣称完整快照验收。[本地验收记录](./releases/2026-11-18-event-wall-local.md)。
- BLOCKED：远端 CI 被既有 picomatch 4.0.7 审计告警拦截；官方无修复版本，本分支未改变依赖或放宽门禁。详情见本地验收记录。
- 发布边界：本轮为本地候选，未合并或部署，不修改生产 D1/R2、权限或 Secret。

## Snapshot — 2026-11-16 v0.5.0 生产发布验收

- 维护者明确授权备份、迁移、上线并检查照片浏览、内容管理和系列栏目；[Issue #54](https://github.com/CMI-Community/Website/issues/54)、[PR #55](https://github.com/CMI-Community/Website/pull/55) 已合并。
- VERIFIED：受保护 production Workflow 从 `4f497c2ab1808d8c5d70d495eb90d6a7b7378a26` 发布，Worker `4c861c69-0633-4da3-afd7-2e9a021641a0`，`0006` 和 528 张历史照片登记成功。原 47 条活动及 49 条私有媒体保持逐行一致。
- VERIFIED：1,285 个引用媒体、数据库和旧 Worker 已备份；私有云分卷回读、媒体哈希与隔离恢复通过；正式站 1,056 个照片变体、203 条公开海报投影与未登录权限边界通过。
- CORRECTED：远端回归发现历史海报公开投影带入管理用 `status`、`version`、`seriesId`；补丁将公开目录和系列详情改用字段白名单。管理 API 保留完整编辑状态，页面展示及数据库不变。
- VERIFIED：公开白名单补丁 PR #56、CI 43793106939 与受保护生产发布 43793819309 通过，最终源码 `5dc72cfc9ba0e76be7282121db160a82b238169d`，Worker `9c0c7d50-8381-49ca-bedb-3c4731d080f5`；203 海报媒体及公开字段回读正常。
- PENDING：真实生产后台操作等待维护者完成 OTP 登录。栏目当前无实际资料，不能将候选合成栏目当作正式栏目。
- [生产发布记录](./releases/v0.5.0.md) 保存部署、备份、验证与限制。既有候选 440 张全状态图继续作为相同 UI 的本地证据，生产只读图单独归档。

## Snapshot — 2026-11-15 图片浏览与社区内容管理（本地候选）

- Issue：[图片浏览与社区内容管理 #54](https://github.com/CMI-Community/Website/issues/54)，T3；[ADR 0012](./adr/0012-community-series-and-photo-management.md)。
- OBSERVED：超高竖图在原照片浏览器伸出手机屏幕，底部切换栏覆盖图像。修改前基线已封存：316 张实际截图、9 项不适用、无待完成项，涵盖桌面、窄屏、横屏及原生校验。
- 本地候选：照片浏览器改用 viewport 尺寸与页面外弹层；后台新增照片与系列栏目管理、活动缩略图总览、历史海报覆盖编辑及栏目归属；公开系列页索引活动和照片。
- VERIFIED：整合 `npm run check`、108 项单元、32 表迁移、完整 E2E 33 passed / 3 skipped，生产依赖审计 0 漏洞；35 组图片比例与视口边界检查通过。候选 440/440 实际状态截图已封存，无缺项。[本地验收记录](./releases/2026-11-15-community-content-local.md)。
- 发布边界：已推送候选并建立[草稿 PR #55](https://github.com/CMI-Community/Website/pull/55)，未合并、未部署、未执行生产迁移或资料导入。旧公共素材域名及既有外部缓存不因官网下架而撤回；新增照片预览沿用原图，未生成独立压缩缩略图。

## Snapshot — 2026-11-15 工具目录与导航

- Issue：[工具目录与捎点路径恢复 #52](https://github.com/CMI-Community/Website/issues/52)。T1：恢复已有路径约定并增加首页入口。
- VERIFIED：从 `v0.4.0` 发布记录分支建立候选；未修改构建的 19 个 Worker 模块与生产逐字节一致，保留活动后台与合作页。
- VERIFIED：工具入口已恢复目录和 `/shaodian/` 分流；捎点代理保持 `3387c76a-a6fe-4713-bc16-50d53065bba1`。
- VERIFIED：首页首屏与吸顶导航已增加「工具」候选，320px 窄屏保留独立 Logo 空间；完整检查、99 项单元及 29 项端到端回归通过，仓库 CI 全绿；生产 320/390/1280px 完整导航链路和原菜单实际点击通过，0 页面脚本错误。
- SHIPPED：官网 Worker `36b3e05f-e04b-4b6e-b093-87f10df859fa`，工具入口 `f356ef2b-4cc5-42b9-8fc2-dd02fd1a942a`；17 个既有官网绑定保持，未变更数据。
- Release：[v0.4.1 记录](./releases/v0.4.1.md)；本次不迁移数据库、不修改成员权限或捎点鉴权。

## Snapshot — 2026-11-07 活动后台正式上线

- `SHIPPED` 生产 Worker `fc9cf3f6-ed2e-475d-a73f-2a98058f3b20`，运行代码 `e5783ee0342533f815cb5d1ecacf3d6a88b01e0d`。[正式发布记录](./releases/v0.4.0.md)
- `VERIFIED` 后台登录入口可用，10 场旧活动与 180 张历史海报保留。负责人指定的活动已公开，正式详情和原海报通过匿名验收。
- 生产模型密钥已配置，完整图文实测待管理员登录。每日备份 Workflow 待配置。迁移前正式备份已回读并隔离恢复。发布代码与证据见 [GitHub Release](https://github.com/CMI-Community/Website/releases/tag/v0.4.0)。

## Snapshot — 2026-11-07 活动后台生产发布准备

- [Issue #50](https://github.com/CMI-Community/Website/issues/50) 已确认上线范围，按 T3 执行。[ADR 0010](./adr/0010-managed-events-and-scoped-integrations.md)、[ADR 0011](./adr/0011-optional-event-autofill.md) 与 [上线操作单](./operations/events-admin-launch-runbook.md)。
- `VERIFIED` 生产首页 200，活动后台与活动 API 404。负责人已在本地验证实际海报和正文可以填写，已发布记录可匿名从本机详情、API 和媒体接口读取。
- `VERIFIED` 10 张真实旧海报已在隔离本地 D1/R2 演练迁移，逐张回读哈希一致；海报未校验时发布门禁拒绝切换。生产 180 张历史海报仍使用原入口。候选继承 v0.3.6 首页导航、合作须知和邀请注册限制。
- `VERIFIED` 候选显示环境，保存后匿名核验活动版本与海报再给出公开链接。lint、typecheck、99 项测试、本地 D1 迁移及 build 通过。生产备份、staging 线上演练和发布待恢复 Cloudflare 登录。

## Snapshot — 2026-11-07 活动自动填写

- 本地分支 `feat/events-admin-2026-11-01` 已接通 GPT-5.4 Mini。新增活动时可用海报和正文填表，再人工核对、编辑和保存。详情见 [OpenAI 接入记录](./活动后台自动填写_OpenAI接入记录_2026-11-06.md) 和 [ADR 0011](./adr/0011-optional-event-autofill.md)。
- 已验证真实模型调用，标题来自合成正文，时间和地点来自合成海报。本地检查通过，99 项测试通过，隔离浏览器回归 29 项通过、3 项跳过。
- 待负责人用实际活动素材验收，并另行确认上线。生产 Worker 未配置本次密钥，D1/R2 生产资源未改动。

## Snapshot — 2026-11-01 活动后台本地实施

- Status: `Local verification complete / awaiting launch approval`，线上未部署。
- Current task：负责人确认活动后台第一版；分支 `feat/events-admin-2026-11-01`，基线 `e6a5707`。
- Scope：10 场迁入 D1、唯一管理员 OTP 手填后台、有限期/权限/范围的 Agent 密钥、私有海报、下架独立记录与备份；180 张历史海报只读。
- Decision：[ADR 0010](./adr/0010-managed-events-and-scoped-integrations.md)。[接口合同](./api-events-admin-v1.md)、[上线与恢复操作单](./operations/events-admin-launch-runbook.md)。
- Verification：lint、typecheck、86 项测试、本地 D1 迁移与 build 通过；完整 e2e 23 passed / 3 skipped；338 个备份文件、14 张海报、4 条独立下架记录隔离恢复核验通过。[实施报告](./活动后台第一版_实施报告_2026-11-01.md) 与 [本地验收记录](./releases/2026-11-01-events-admin-local.md) 保存范围及证据；不沿用下面旧版测试数字。
- Release boundary：未 push、未合并、未 deploy，未线上 D1/R2 写入。真实邮箱投递、云端绑定/套餐、私有桶与旧公开地址撤除、定时备份仍待上线前执行。

## Snapshot — 2026-11-03 顶部导航合作入口

- Status：`Shipped`。[首页](https://cmi.community/) 首屏顶部与滚动后固定导航均可进入“活动合作须知”。
- Current task：延续 [Issue #45](https://github.com/CMI-Community/Website/issues/45)，T1；[PR #48](https://github.com/CMI-Community/Website/pull/48) 已合并。
- Runtime：`main@0e78cfa08fe85cd22045e5aa619af30ce112e666`；Worker `725d9cce-f3fc-4dbf-b726-2a9b89d32e7b`。[production run](https://github.com/CMI-Community/Website/actions/runs/41677507280) 经受保护 Environment 成功，无 D1 migration。
- Scope：首屏及固定导航增加入口，手机收束排布。无正文、依赖、业务资料、权限或 Secret 变化；未纳入本地活动后台工作。
- `VERIFIED`：[required CI](https://github.com/CMI-Community/Website/actions/runs/41676063564) 全绿；本地 check 55 tests / 16 表 D1 / SSR / dry-run，完整 E2E 17 passed / 3 skipped。合并文件树与候选一致。
- `VERIFIED`：[staging run](https://github.com/CMI-Community/Website/actions/runs/41676894157) 与 production 成功，三视口两处链接完整可见、无溢出，键盘激活与无脚本首屏链接通过，0 page errors。
- `VERIFIED`：baseline 123/123、candidate 135/135 为隔离合成完整状态；production 12/12 为本次导航及焦点的真实公开只读补拍，全部封存并目视核对。详见 [v0.3.6 Release Record](./releases/v0.3.6.md)。
- Next：进入常规观察。v0.3.6 tag 固定运行提交，后续文档提交不代表新运行版本；回滚点为 v0.3.5 Worker。

## Snapshot — 2026-11-03 合作须知页面

- Status：`Shipped`。[活动合作须知](https://cmi.community/cooperation) 与首页入口已上线；正文继续标为讨论稿。
- Current task：[Issue #45](https://github.com/CMI-Community/Website/issues/45)；[PR #46](https://github.com/CMI-Community/Website/pull/46) 已合并，T1。
- Runtime：`main@49480abcc393d01310a036c13052fc48081ef3c7`；Worker `add96e4a-d05c-4002-992e-812802a04b79`。[production run](https://github.com/CMI-Community/Website/actions/runs/41667981628) 经受保护 Environment 发布成功，无 D1 migration。
- Scope：六条已确认正文、平等对话、六节目录、键盘与打印阅读。无 R2 业务资料、权限或 Secret 变更；本地活动后台工作没有纳入本次运行提交。
- `VERIFIED`：最终候选与合并文件树一致；[PR CI](https://github.com/CMI-Community/Website/actions/runs/41665026894)、[main CI](https://github.com/CMI-Community/Website/actions/runs/41667834001)、staging 与 production 均成功。
- `VERIFIED`：干净环境 check 通过，55 tests / 16 表 D1 / SSR / dry-run；完整本地 E2E 16 passed / 1 flaky（旧兰纳页重试通过）/ 3 skipped。staging、production 三视口六节正文、无溢出、深链、键盘、首页入口、无脚本与打印检查通过，0 page errors。
- `VERIFIED`：baseline 99/99、最终 candidate 123/123 为本地隔离合成状态；production 24/24 为本次变更的真实公开只读补拍。归档已封存并目视核对，路径与边界见 [v0.3.5 Release Record](./releases/v0.3.5.md)。
- `CORRECTED`：首轮旧依赖安全门禁失败后做同主版本兼容修复，生产审计为 0；Better Auth 1.7 的拒绝包装通过 endpoint before hook 保留 403，数据库钩子继续限制身份创建，E2E 确认拒绝无账号写入。原始失败与较早快照保留。
- Next：进入常规观察；若出现回归，按 Release Record 回滚。v0.3.5 tag 固定实际运行提交，发布记录的文档提交不代表新运行版本。

以下保留已发布版本的历史工作台。

## Snapshot

- Status: `Shipped`
- Current task：[Issue #39：更新 CMI TALK #13 与 10 月 4 日跨文化双路线活动](https://github.com/CMI-Community/Website/issues/39)。
- Current focus：[PR #40](https://github.com/CMI-Community/Website/pull/40) 已合并，v0.3.4 已在 production 完成 R2、Worker、正式域名和双视口验收。
- Next step：进入常规观察；若无回归，本任务无后续发布操作。
- Latest production runtime release: [v0.3.4](https://github.com/CMI-Community/Website/releases/tag/v0.3.4)
- Latest governance release: [v0.1.1](https://github.com/CMI-Community/Website/releases/tag/v0.1.1)

## Commander View

- `VERIFIED`：2026-09-22 公众号原文确认 09-26《把清迈过成家》实际为 CMI TALK #13，18:00–20:00，CMI 新空间 · 明月山庄；官网当前 #14 记录需要原位纠错而非新增重复活动。
- `VERIFIED`：2026-09-29 公众号原文确认 10-04 17:30–19:30 在 CMI 新空间同步举行大人《明月照他乡》纪录片放映交流与 5–12 岁“小小文化家”儿童体验，应作为一场双路线活动建模。
- `VERIFIED`：两张 1024×1536 WebP 已写入 staging R2 独立版本化路径并逐对象回读，SHA-256 分别为 `49125b71…fe5` 与 `31a69f9c…640c`；嘉宾分图和分路线海报不伪装为独立活动。
- `VERIFIED / CORRECTED`：`npm run check` 全绿（55 tests、16 表 D1 smoke、SSR 与 staging dry-run）；本地 Playwright 首轮在媒体密集首页等待全部图片 `load` 时出现桌面冷加载超时，活动路径单 worker 2/2。将首页导航等待收束为 `domcontentloaded` 后，完整桌面/390px 为 17 passed / 3 skipped。
- `VERIFIED`：[PR #40 required CI](https://github.com/CMI-Community/Website/actions/runs/36524792000) 全绿；[staging run 36525212516](https://github.com/CMI-Community/Website/actions/runs/36525212516) 发布 Worker `1dc7a8bf-9bac-4bdb-b562-48df2ad02e41`，D1 无待迁移。
- `VERIFIED / RETRIED`：staging 活动路径、真实海报和所有业务回归通过；完整远端跑次仅暴露旧 Photo Museum 横向固定导航的 DOM/滚动时序与媒体 `load` 超时，改为明确 DOM 就绪、原生链接激活和目标滚动后，关联桌面/390px 专项 6/6 通过。
- `VERIFIED`：Playwright CLI 在 staging 1440×1200 与 390×844 真实浏览器确认新活动标题、公众号链接和两张 1024×1536 海报；页面宽度分别为 1440/1440 与 390/390，控制台 0 errors / 0 warnings。
- `SHIPPED`：[PR #40](https://github.com/CMI-Community/Website/pull/40) 合并为 `main@2275689`；受保护 [production run 36531344069](https://github.com/CMI-Community/Website/actions/runs/36531344069) 发布 Worker `f4edae60-8657-43a1-9649-6cc893f7fcf1`，无 D1 migration。
- `VERIFIED`：production R2 与正式域名两张海报回读 SHA-256、字节数和 1024×1536 尺寸均一致；远端完整套件 23 passed / 5 skipped，1440/390 无溢出、0 console errors/warnings，健康接口为 production，`www` 308 保留 path/query。
- `VERIFIED`：[v0.3.4 Release Record](./releases/v0.3.4.md) 固定发布源、两张媒体哈希、Worker、验收证据和回滚点；上一 Worker `33f34d05-7dc0-4fd1-bb15-02cd19e715cb` 保留为直接回滚版本。
- 等待决定：无；当前按用户“更新到官网”要求推进到正式发布。本轮不修改 D1、公共 API、权限或 Secret。
- `CORRECTED`：v0.3.3 依据 09-15 招募推文将 09-26 活动登记为 CMI TALK #14；09-22 正式活动推文明确定稿为 CMI TALK #13，#39 以正式推文原位纠正标题、期次、详情链接和海报，不新增重复活动。
- `SHIPPED`：[PR #37](https://github.com/CMI-Community/Website/pull/37) 已合并为 `main@0be373b`；受保护 [production run 35425778758](https://github.com/CMI-Community/Website/actions/runs/35425778758) 发布 Worker `33f34d05-7dc0-4fd1-bb15-02cd19e715cb`，本轮不修改 D1、公共 API、权限或报名系统。
- `CORRECTED`：[PR #37 首轮 CI](https://github.com/CMI-Community/Website/actions/runs/35424319438) 在功能检查前因 GHSA-82fw-gwwq-j7x9 失败；Vitest 已从 4.1.10 升至 4.1.11，Node 24 下 production audit 为 0 vulnerabilities，完整本地门禁和双视口 E2E 重新通过。
- `VERIFIED / CORRECTED`：[PR #37 required CI](https://github.com/CMI-Community/Website/actions/runs/35424648359) 通过；branch staging Worker `53896bd4-6ed5-46e0-bf57-2227c64fb8f0` 已发布。首轮远端活动用例暴露 staging 期望表漏掉本轮三条记录，补齐后定向双视口 2/2、完整远端 23 passed / 5 skipped。
- `VERIFIED`：staging 真实浏览器 1440×900 与 390×844 均为 2 条即将举行、5 条近期已完成；三张新海报自然宽度均为 1024，页面宽度分别为 1440/1440 与 390/390，两个视口均为 0 console warnings/errors。
- `VERIFIED`：production 三张版本化 R2 海报直接回读和正式域名回读的尺寸、SHA-256 均与上传前一致；完整远端套件 23 passed / 5 skipped，双视口无横向溢出且 0 console warnings/errors。
- `VERIFIED`：[v0.3.3 Release Record](./releases/v0.3.3.md) 固定发布源、三张媒体哈希、Worker、验收证据和回滚点；上一 Worker `587d15b1-1d00-4990-88b7-c6be6ca459dd` 保留为直接回滚版本。
- `SHIPPED`：[PR #33](https://github.com/CMI-Community/Website/pull/33) 合并为 `main@591f167`；受保护 [production run 33838626209](https://github.com/CMI-Community/Website/actions/runs/33838626209) 发布 Worker `587d15b1-1d00-4990-88b7-c6be6ca459dd`。三条活动和三张新海报已在正式域名验收。
- `VERIFIED`：production 单 worker 完整远端套件 23 passed / 5 skipped；1440×900 与 390×844 均无页面溢出，0 console warnings/errors、0 page errors。健康接口为 production，`www` 308 保留 path/query。
- `VERIFIED`：[v0.3.2 Release Record](./releases/v0.3.2.md) 固定发布源、三张媒体哈希、运行版本、验收证据和回滚点；上一 Worker `b072eaae-fb4a-457e-ba63-5420f799ee7f` 保留为直接回滚版本。
- `VERIFIED`：#32 新增 2026-08-26、09-02 两场 CMI AI+3D 蒙福学校工坊与 09-06《从「他们应该」到「我们可以」》分享会；两场工坊共用一篇推文但保留独立 ID、海报和期次。
- `VERIFIED`：分享会公众号原文写 09-05，内容负责人明确更正为 09-06；发布版海报只替换日期面板，原图、修正版 PNG 与最终 WebP 的 QR 均解码为同一微信载荷。第二篇推文公开元数据确认 09-02 13:30、蒙福学校高中年级和校内活动。
- `VERIFIED`：三张 1024×1536 WebP 已写入 staging / production R2 版本化路径，并分别逐对象回读 SHA-256 与本地一致；本轮无 D1 migration、公共 API 或权限变化。
- `SHIPPED`：[PR #30](https://github.com/CMI-Community/Website/pull/30) 合并为 `main@fd0c945e`；受保护 [production run 33143337095](https://github.com/CMI-Community/Website/actions/runs/33143337095) 发布 Worker `b072eaae-fb4a-457e-ba63-5420f799ee7f`。健康接口为 production，`www` 308 保留 path/query；本轮无 D1 migration、R2 写入或公共 API 变化。
- `VERIFIED`：production 完整单 worker 套件为 21 passed / 5 skipped / 2 冷加载超时；两条超时路径随后各连续复测 3 次，共 6/6 通过。1440×900 与 390×844 目视确认连续时间带、三期顺序、NOW、空的已完成分组和无页面横向溢出；控制台 0 errors / 0 warnings。
- `VERIFIED`：[v0.3.1 Release Record](./releases/v0.3.1.md) 固定发布源、运行版本、验收证据和回滚点；上一 Worker `07a64070-bf94-4d55-96c1-493a1c9aaec4` 保留为直接回滚版本。
- `DECIDED`：[ADR 0009](./adr/0009-recent-activity-timeline.md) 替代 ADR 0008 的“开始即移出”规则；活动在 `endsAt` 后立即进入右侧和 Event Museum，首页默认保留最近 5 场且为每场提供至少 24 小时可见保障。
- `VERIFIED`：#29 本地实现完成：左侧按进行中→即将举行排列，右侧展示已完成，NOW 分隔、两组快捷定位、三态文字、空状态、3D、放大层、详情新窗口与焦点恢复均由同一目录投影；Event Museum 只接收 `now >= endsAt` 的活动。
- `VERIFIED`：#29 本地 `npm run check` 全绿（52 unit tests、16 表 D1 smoke、SSR 与 staging dry-run）；干净临时服务下 Playwright 桌面/390px 为 17 passed / 3 skipped。1440×900 与 390×844 目视确认连续时间带、已完成定位和放大层无页面横向溢出，控制台无 errors / warnings。
- `VERIFIED`：[Draft PR #30 required CI](https://github.com/CMI-Community/Website/actions/runs/33141442712) 从 `314169bb` 全绿；foundation 覆盖依赖审计、公开边界、trace、52 tests、D1、SSR、staging dry-run 与双视口浏览器。
- `VERIFIED`：[staging run 33141592425](https://github.com/CMI-Community/Website/actions/runs/33141592425) 发布 Worker `260d52a9-a7a9-494a-8cdb-288b0639f28a`；D1 无待执行迁移，production job 明确未运行。
- `VERIFIED`：staging 远端完整套件在单 worker 下为 23 passed / 5 skipped，覆盖 1056 个 Photo Museum WebP、三语兰纳、Projects、时间线、Event Museum、海报、身份与反馈；1440×900 和 390×844 目视通过，页面控制台 0 errors / 0 warnings。
- `VERIFIED`：production D1 为 36 entries / 158 media / 174 associations / 1 import，14 cleared 对外可见、22 research_only 服务端隐藏；production R2 217/217 双重回读验证通过，三张活动海报公开回读哈希一致。
- `VERIFIED`：[production run 33132639117](https://github.com/CMI-Community/Website/actions/runs/33132639117) 从 `main@6cdff7dd` 发布 Worker `07a64070-bf94-4d55-96c1-493a1c9aaec4`；最终远端 Playwright 23 passed / 5 skipped，1440×900 与 390×844 真实浏览器无横向溢出或持续控制台告警。
- `VERIFIED`：[旧站 PR #1](https://github.com/CMI-Community/lanna-museum-day-chiang-mai/pull/1) 已合并；Vercel `dpl_9TgfGckPLhTSnieL5XVioePGNLNd` 提升后，9 条中英泰首页/回顾规则均为 308，静态资产保持 200，六个用户入口最终均落到 CMI 200。
- `VERIFIED`：[PR #21](https://github.com/CMI-Community/Website/pull/21) 已通过验收并合并，[#20](https://github.com/CMI-Community/Website/issues/20) 已关闭；该 T1 随 v0.3.0 进入 production。
- `VERIFIED`：[PR #23](https://github.com/CMI-Community/Website/pull/23) 已合并项目路由、审核式目录、D1 模型与幂等导入器；第二组迁移从该 `main` 基线独立实施。
- `VERIFIED`：旧 Supabase 已恢复并冻结：36 条档案均为公开状态；`pattern-submissions` 有 160 个对象、150,120,950 字节；档案表三类运行角色只保留读取权限，提交函数固定返回 410。
- `VERIFIED`：160 个 Storage 对象已完整下载到仓库外受控目录；对象数、总字节和 160/160 ETag/MD5 均一致，并生成逐对象 SHA-256 manifest。
- `VERIFIED`：旧站迁移基线为 Vercel 部署 `dpl_3ZTaLWQoe9xWdEAcwwnt3mQ1FFok` / 提交 `8714afac`；当前旧域名由 `dpl_9TgfGckPLhTSnieL5XVioePGNLNd` 执行 308，原部署保留回滚。
- `VERIFIED`：兰纳站已拆为项目壳、体验模块、回顾、三语字典、档案投影、Canvas 导出和局部样式；首页不加载兰纳代码或媒体，项目页不再包含 Supabase 浏览器客户端、提交表单或旧 Vercel 资产请求。
- `VERIFIED`：本地 D1 导入为 36 条档案、158 个去重媒体对象、174 个角色关联；14 条 `cleared` 对外可见，22 条 `research_only` 由服务端隔离。CMI-LN-0046/0047 的未经核验生成式叙述已转换为明确 `UNKNOWN`，原始导出保持不改且不入 Git。
- `VERIFIED`：本地 R2 迁移清单包含 158 个档案对象与 59 个线上基线站点资产，共 217 个对象、217,384,137 字节；217/217 已逐对象回读并核对 SHA-256。
- `VERIFIED`：staging D1 已导入 36 条公开档案、158 个媒体对象与 174 个角色关联；14 cleared / 22 research_only、1 个导入批次、零缺失详情图、零外键异常。同一修正后 SQL 连续重放两次成功。
- `VERIFIED`：staging R2 已写入版本前缀内 217 个对象、217,384,137 字节；上传回读与独立 `verify-only` 均为 217/217，清单 SHA-256 为 `d7889bf9…`。
- `CORRECTED`：首次 staging 重放发现导入器的固定批次审计日志仍使用随机 ID，导致第二次执行冲突；现改为由批次清单派生稳定 ID 并 `ON CONFLICT DO NOTHING`。旧生成器产生的 1 条重复 staging 审计已精确删除，保留 1 条稳定审计；档案数据未删除。
- `VERIFIED`：[PR #24](https://github.com/CMI-Community/Website/pull/24) 已合并到 `main` 提交 `72b1b586`；staging Worker `ffea982c-584e-4983-8d55-2b52d201d98b` 部署成功，当次 production job 明确跳过；#22 已在最终 cutover 后关闭。
- `VERIFIED`：首次 staging 导出用例点击早于客户端挂载的问题已用明确挂载信号修正；导出专项连续 3/3 通过，完整远端套件最终为 21 passed / 5 skipped，覆盖三语、14 条 cleared 档案、首页两处菜单、Museum、社交、海报、权限和 1080×1350 PNG。
- `VERIFIED`：staging 目视检查覆盖 1440×900 中文项目、390×844 中文档案、泰文回顾和首页 Projects 面板；四个视图均无横向溢出，泰文头部原图和元素边界确认菜单完整可点。
- `VERIFIED`：[PR #25](https://github.com/CMI-Community/Website/pull/25) 与 [PR #27](https://github.com/CMI-Community/Website/pull/27) 已依次合并；旧站 [PR #1](https://github.com/CMI-Community/lanna-museum-day-chiang-mai/pull/1) 从已部署提交 `8714afac` 的独立干净 worktree 完成三语与 `/recap` 永久跳转。
- `VERIFIED`：[Draft PR #25 required CI](https://github.com/CMI-Community/Website/actions/runs/33080710778) 全部通过：依赖审计、公开边界、T3 追踪、类型、46 tests、D1、SSR、staging dry-run 与桌面/390px 浏览器 13 passed / 3 skipped。
- `VERIFIED`：[#26](https://github.com/CMI-Community/Website/issues/26) 已建立；第 27 期公众号原文核实活动为 2026-08-30 12:30–17:30（清迈时间），标题、公开海报与详情链接齐全。实现使用 [ADR 0008](./adr/0008-upcoming-activity-lifecycle.md) 的代码审核式目录，不建设活动 CMS。
- `VERIFIED`：第 27 期海报已优化为 864×1821 WebP，并写入 staging R2 版本化路径；回读后的 361,972 字节与 SHA-256 `37f8b7ac…e71e42c` 一致。原始公众号抓取、临时导出与源文件均未进入 Git，production R2 未改变。
- `VERIFIED`：#26 本地实现已完成：Projects 面板明确显示一级系列和二级期次，第 27 期外链与第 26 期内链并列；Discord 降为普通末位入口；首页近期区支持最多 5 条、横向滚动、指针 3D、放大层、焦点恢复和减少动画，开始时刻后自动投影到 Event Museum。
- `VERIFIED`：#26 本地 `npm run check` 全绿（50 unit tests、16 表 D1 smoke、SSR 与 staging dry-run）；Playwright 桌面/390px 为 17 passed / 3 skipped。真实浏览器复核两级菜单、手机放大层与横向布局，控制台无 errors / warnings。
- `VERIFIED`：[PR #27](https://github.com/CMI-Community/Website/pull/27) 以 stacked review 完成并合并；#26 在 production 证据 PR 中关闭。
- `VERIFIED`：[Draft PR #27 required CI](https://github.com/CMI-Community/Website/actions/runs/33084658539) 全绿：依赖审计、公开边界、T3 追踪、类型、50 tests、D1、SSR、dry-run 与桌面/390px 浏览器 17 passed / 3 skipped。
- `VERIFIED`：staging Worker `b90d343c-3ea8-49fc-8ef5-e321188bdea7` 已从提交 `8b48a06` 发布；production 与旧 Vercel 均保持 200 且未切换。海报同域入口为 200 `image/webp`、immutable，远端 SHA-256 与上传前一致。
- `VERIFIED`：staging 完整远端 Playwright 为 23 passed / 5 skipped，覆盖三语兰纳、第 26/27 期、Photo Museum 1056 个变体、Event Museum 180 条公共目录、身份与反馈。1440×900 与 390×844 的首页、两级面板和放大层目视通过，控制台 0 errors / 0 warnings。
- `VERIFIED`：[《牛来》公众号原文](https://mp.weixin.qq.com/s/0Z1DTbX93zrAfwlCVxjzGg) 经真实浏览器核实：标题“CMI 吃饭俱乐部 #1 · 周五《牛来》观影”，2026-08-28 16:00–20:00（清迈时间），CMI Studio，限 10 人，每人带一份愿意分享的食物；文章发布时间为 2026-08-27 19:57:21。
- `VERIFIED`：用户提供的 941×1672 PNG 已在仓库外优化为 337,210 字节 WebP，并写入 staging R2 `activities/cmi-dinner-club/01-niulai-screening/v1/poster.webp`；回读 SHA-256 `4d022246…af6dfc` 一致，production R2 未写入。
- `VERIFIED`：《牛来》已进入同一审核式活动目录；2026-08-28 16:00 前，首页按开始时刻从近到远显示《牛来》在左、第 27 期在右，达到各自开始时刻后按同一目录自动进入 Event Museum。新增两张卡片暴露的 390px 网格固有宽度外溢已通过活动区 `min-width: 0` 和手机头部收束修正。
- `VERIFIED`：本轮 `npm run check` 全绿（50 unit tests、16 表 D1 smoke、SSR 与 staging dry-run）；本地 Playwright 桌面/390px 为 17 passed / 3 skipped，覆盖两张卡片顺序、真实外链、放大层、焦点、减少动画、Event Museum 流转、Projects 面板与无横向溢出。
- `VERIFIED`：[Draft PR #27 本轮 required CI](https://github.com/CMI-Community/Website/actions/runs/33126046778) 通过；从提交 `c1ecb17` 发布 staging Worker `8aee0ea9-97b5-42d5-8c8f-03be02a2bc5e`。production 与旧 Vercel 未改变。
- `VERIFIED`：staging 远端 Playwright 为 23 passed / 5 skipped；桌面与 390px 均显示《牛来》在左、第 27 期在右，文案、两条公众号地址、真实尺寸、放大层和生命周期准确。390px `scrollWidth === clientWidth === 390`，Projects 面板在视口内，控制台 0 errors / 0 warnings；《牛来》同域海报回读哈希继续为 `4d022246…af6dfc`。
- `VERIFIED`：[新云南市场公众号原文](https://mp.weixin.qq.com/s/SW_BaQ3eFgWgsYBxWoftlQ) 经真实浏览器核实：标题“8月29日｜ 清迈新云南市场 CMI 社区义卖 #1”，2026-08-29 周六 07:00–12:00（清迈时间），地点为清迈新云南市场，内容为二手书籍与 3D 打印玩具社区义卖；文章发布时间为 2026-08-28 06:30:31。
- `VERIFIED`：用户提供的义卖 PNG 为 1024×1535、2,487,213 字节，SHA-256 `4d78f162…e962cf`；原图不进入 Git。
- `VERIFIED`：义卖海报已在仓库外优化为 1024×1535、337,432 字节 WebP，并写入 staging R2 `activities/cmi-community-sale/01-new-yunnan-market/v1/poster.webp`；回读 SHA-256 `ef9a2aae…b2a6d2` 与上传前一致，production R2 未写入。
- `VERIFIED`：义卖活动已进入统一审核式目录；8 月 28 日 16:00 前首页顺序为《牛来》→ 新云南市场义卖 → 第 27 期，达到各自开始时刻后逐期进入 Event Museum。`npm run check` 全绿；本地 Playwright 桌面/390px 为 17 passed / 3 skipped，三期标题、详情、生命周期、放大层、焦点和无横向溢出通过。
- `VERIFIED`：[Draft PR #27 本轮 required CI](https://github.com/CMI-Community/Website/actions/runs/33129773926) 全绿；从提交 `e62a612` 发布 staging Worker `8c62debd-80bc-458f-874a-49c7bd5efcfd`。义卖同域 WebP 为 337,432 字节，SHA-256 `ef9a2aae…b2a6d2` 与上传前一致；远端 Playwright 为 23 passed / 5 skipped。
- `VERIFIED`：staging 1440×900 与 390×844 目视确认三张海报顺序、手机横向滑动、新义卖放大层、日期时间、详情链接和 Escape 焦点恢复；真实尺寸为 941 / 1024 / 864，页面无横向溢出，Projects 面板在手机视口内，控制台 0 errors / 0 warnings。
- `SHIPPED`：内容负责人于 2026-08-28 明确要求把已验收 staging 推送到正式版；production 已按 D1/R2 → Worker → 双视口验收 → Release Record/GitHub Release 的门禁执行。22 条 `research_only` 继续隐藏，6 个孤立源对象继续不公开。
- `VERIFIED`：2026-08-11 旧 `poster-wall` Worker 误覆盖 production 后，已从本仓库 `main` 恢复 `cmi-community-platform` Worker `6cb12718-4630-43b1-8988-7598e6043f8d`；根路径重新直接呈现三屏正式首页。
- `VERIFIED`：公开仓库、Apache-2.0、Issues、Discussions、required CI 和 production 人工批准均已启用。
- `VERIFIED`：`cmi.community` 当前由 `cmi-community-platform` Worker `07a64070-bf94-4d55-96c1-493a1c9aaec4` 提供服务；上一 Worker `d5703143-aeb3-4676-9f07-6c42e860fe92` 保留为回滚点。
- `VERIFIED`：当前公共档案为 180 张海报；新 D1 保留 3 条留言和 2 条投票；首位管理员已建立，一次性 bootstrap Secret 已删除。
- `VERIFIED`：三位一体工作台、T1/T2/T3 记录和 required traceability gate 已通过真实 PR CI。
- `ASSUMED`：旧 Worker 与旧反馈 D1 继续保留到明确结束稳定观察期；删除前必须另建 Issue 并给出回滚替代方案。
- `VERIFIED`：Photo Museum v1 输入已锁定为 27 张用户指定照片，原片不进入公开仓库。
- `VERIFIED`：27 张照片的 1280px / 2560px WebP 与公共目录已上传 staging R2；staging Worker 版本 `99d4ddd4-6ccc-4344-8f52-a273f040bd70` 已通过桌面与 390px 验收。
- `VERIFIED`：新增私有目录有 508 个文件，其中 7 个与 v1 原片完全重复；全部可读取的 501 张唯一新素材与 v1 合并为 528 张 v2。
- `VERIFIED`：Photo Museum v2 已生成并核验 1056 个 WebP（322MB），上传 staging R2 后逐项验证两档资产；staging Worker 为 `796915a9-f000-4e8c-b321-411f5b9a1e61`。
- `VERIFIED`：Photo Museum v2 目录与 1056 个 WebP 已上传 production R2，目录最后发布且从远端回读一致。

## Project Goal

把 CMI 官网建设成可长期承载社区身份、内容发布、公共档案、反馈和可撤销实验的平台，同时维持公开安全边界和可回滚发布能力。

## Scope

### In Scope

- React Router 全栈、Cloudflare Workers、D1、R2 和 Better Auth 平台地基。
- `identity`、`publishing`、`media`、`poster-wall`、`feedback`、`experiments` 领域模块。
- Community Hero、Photo Museum、Event Museum 组成的正式根路径首页。
- 顶部与吸顶导航共用的 Projects 系列与期次入口。
- 首页近期活动连续时间带、代码审核式活动目录和按开始/结束时刻形成三态并进入 Event Museum 的公共投影。
- Projects 原生路由、代码审核式项目模块、三语地址与只读文化档案投影。
- WaytoAGI 清迈场第 26 期兰纳博物馆站及其 D1/R2 数据媒体迁移。
- GitHub Issues、ADR、Experiment、PR、CI 和 Release Record 组成的可追溯协作流程。

### Out of Scope

- 完整 CMS 后台、公开注册、社区关系图谱和完整英文内容。
- Projects 与活动的 D1/CMS 自助发布、草稿审核和无代码页面搭建器。
- Pattern Garden 代码/数据迁移与未经审核的本地 FAM 新增内容。
- 未经内容负责人明确批准的 production 发布和旧 Vercel 永久跳转。
- 原始海报、5.7GB 私有归档、SQLite、生产数据导出和内部授权材料。
- 完整聊天记录或模型内部推理归档。

## Key Decisions

| Date | Decision | Reason | Status |
| --- | --- | --- | --- |
| 2026-08-07 | [ADR 0001：采用全栈平台地基](./adr/0001-platform-foundation.md) | 官网需要服务端身份、内容、媒体和审计能力 | `Accepted` |
| 2026-08-07 | [ADR 0002：代码许可与 CMI 品牌分离](./adr/0002-open-source-and-brand-boundary.md) | 允许技术复用，同时保护品牌与社区内容 | `Accepted` |
| 2026-08-07 | [ADR 0003：邀请制身份与单一发布源](./adr/0003-identity-and-publishing.md) | 权限、账号关联和运营内容需要服务端唯一真相源 | `Accepted` |
| 2026-08-08 | [ADR 0004：三位一体可追溯协作](./adr/0004-traceability-governance.md) | 防止长期开发、实验和回滚造成上下文断裂 | `Accepted` |
| 2026-08-10 | [ADR 0005：三屏首页与版本化公共照片目录](./adr/0005-homepage-museums-and-public-photo-catalog.md) | 根路径、公共媒体目录和社交入口需要长期兼容及回滚 | `Accepted` |
| 2026-08-10 | [ADR 0006：Photo Museum v2 的高密度布局与规模化目录](./adr/0006-photo-museum-v2-density-and-scale.md) | 528 张规模需要新的缩略图尺寸、七轨分配与独立回滚版本 | `Accepted` |
| 2026-08-27 | [#20：Projects 项目系列下拉菜单](https://github.com/CMI-Community/Website/issues/20) | 导航入口比首屏展示卡更克制，并可用同一审核式目录持续增加期次 | `Accepted / T1` |
| 2026-08-27 | [ADR 0007：Projects 原生路由与兰纳档案迁移](./adr/0007-project-native-routing-and-lanna-migration.md) | 后续活动需要同域发布、模块隔离、D1/R2 单一运行边界和独立切换回滚 | `Accepted / T3` |
| 2026-08-27 | [ADR 0008：近期活动目录与 Event Museum 自动流转](./adr/0008-upcoming-activity-lifecycle.md) | 尚未开始与历史活动需要共享日期、海报和详情真相源，并在请求时自动切换 | `Superseded / T3` |
| 2026-08-28 | [ADR 0009：近期活动使用双侧连续时间线](./adr/0009-recent-activity-timeline.md) | 首页需要同时显示未来、进行中与最近完成活动，并保留 24 小时最短回看窗口 | `Accepted / T3` |

## Options Considered

| Option | Pros | Cons | Current stance |
| --- | --- | --- | --- |
| 工作台 + Issues + Milestones | 一页总览，任务状态仍由 GitHub 管理 | 需要每次交付更新上下文声明 | `Selected` |
| GitHub Project 看板 | 可视化较强 | 增加权限、字段和重复维护 | `Rejected for now` |
| 公私双轨记录 | 可以保留敏感细节 | 容易形成第二真相源 | `Rejected` |
| 保存完整聊天 | 信息最全 | 噪音、隐私和可读性风险高 | `Rejected` |
| 首屏项目年鉴横带 | 系列与期次可同时获得高曝光 | 挤压现有 CMI 主叙事、Museum 与手机首屏 | `Rejected for #20` |
| 两处导航共用 Projects 下拉菜单 | 不改变首屏内容层级，随滚动始终可达 | 需要处理两个导航状态与移动端越界 | `Selected for #20` |
| 代码审核式活动目录 | 无后台成本即可统一近期区与 Event Museum 生命周期 | 新增活动仍需 PR 与 R2 上传 | `Selected for #26` |
| 立即建设 D1 活动 CMS | 运营可自助上传与发布 | 需要权限、草稿、审核、媒体与审计完整项目 | `Rejected for #26` |

## Task Board

### Now

- [x] [#39](https://github.com/CMI-Community/Website/issues/39) 核对两篇公众号原文并确定纠错/新增边界。
- [x] 完成活动目录、版本化媒体、单元测试、完整门禁与双视口本地回归。
- [x] 创建 PR、通过 required CI 并部署 staging。
- [x] 完成 staging 远端套件与桌面/390px 真实浏览器验收。
- [x] 合并、受保护 production 发布、正式域名验收与 v0.3.4 发布归档。

### Next

- [x] 合并项目路由、D1 模型、幂等导入器与第一组 PR。
- [x] 从已冻结 Supabase 完成数据库/Storage 受控导出与逐项校验。
- [x] 拆分兰纳模块、迁移三语页面、只读档案与媒体工具。
- [x] 完成第二组 PR required CI、staging D1/R2/Worker 和桌面/手机验收。
- [x] 内容负责人确认公开边界并批准后，完成 production cutover、旧站跳转与 Release Record。

### Later

- 暂无；未收敛想法先进入 [GitHub Discussions](https://github.com/CMI-Community/Website/discussions)。

### Done

- [x] [v0.3.3：食天然、冰皮月饼与 CMI TALK #14](https://github.com/CMI-Community/Website/releases/tag/v0.3.3)
- [x] [v0.3.0：Projects、兰纳原生迁移与近期活动](https://github.com/CMI-Community/Website/releases/tag/v0.3.0)
- [x] [#26 建立近期活动自动流转与 Projects 层级展示](https://github.com/CMI-Community/Website/issues/26)
- [x] [#22 建立 Projects 原生发布框架并迁移兰纳第 26 期](https://github.com/CMI-Community/Website/issues/22)
- [x] [#20 在两处导航增加 Projects 系列与期次菜单](https://github.com/CMI-Community/Website/issues/20)
- [x] [#16 恢复三屏官网并发布 v0.2.1 小红书入口](https://github.com/CMI-Community/Website/issues/16)
- [x] [#13 建设 Community / Photo Museum / Event Museum 三屏首页](https://github.com/CMI-Community/Website/issues/13)
- [x] [v0.2.0：三屏首页与 528 张 Photo Museum](https://github.com/CMI-Community/Website/releases/tag/v0.2.0)
- [x] [#11 建立三位一体可追溯协作地基](https://github.com/CMI-Community/Website/issues/11)
- [x] [v0.1.1：任务、思考、过程协作地基](https://github.com/CMI-Community/Website/releases/tag/v0.1.1)
- [x] [v0.1.0-foundation：CMI 官网长期技术地基](https://github.com/CMI-Community/Website/releases/tag/v0.1.0-foundation)

## Risks And Open Questions

| Type | Item | Impact | Owner/Next check | Status |
| --- | --- | --- | --- | --- |
| Rollback | 旧 Worker 与旧反馈 D1 仍在稳定观察期 | 提供生产回滚能力，也增加资源识别成本 | 删除前新建 T3 Issue 并重新验证资源 | `OBSERVED` |
| Product | 正式三屏首页已成为 production 根路径 | 边缘发布后有短暂新旧 Worker 传播窗口 | 传播稳定后连续检查根路径，完整 production 验收已通过 | `VERIFIED` |
| Media | Photo Museum v2 为 528 张、1056 个 WebP | 损坏源图、重复项或漏传会破坏墙面与全屏浏览 | 本地目录完整性和 staging 两档公开入口已逐项通过 | `VERIFIED` |
| Performance | 七条动态轨道会逐步加载 528 张缩略图 | 手机内存、流量和帧率可能上升 | 720px 缩略图、内容负责人真机验收、390×844 production 动画/全屏交互已通过 | `VERIFIED` |
| Maintenance | Dependabot 已产生多项待审 PR | 依赖升级可能影响 Node 24 和 Cloudflare 兼容性 | 逐项通过 CI 后合并，不批量猜测兼容性 | `OBSERVED` |
| Navigation | Projects 菜单在顶部与吸顶导航各有一个实例 | 可能造成手机拥挤、隐藏焦点或下拉越界 | 共用目录与组件；production 自动化与真实浏览器验证 Escape、外部点击、390px 和隐藏导航焦点 | `VERIFIED` |
| Migration | 兰纳旧 Supabase 已恢复、冻结并完成受控导出 | 36 条记录、160 个源对象和哈希已锁定；目标需保持公开边界 | production 为 36 entries / 158 media / 174 associations；217 个 R2 对象上传回读和独立验证一致 | `VERIFIED` |
| Rights | 36 条在线档案中 22 条仍标记需要权利复核 | 不能把源端 `rights_review=true` 误标为已授权 | production 保留为 `research_only` 并由服务端隔离；只有 14 cleared 对外投影 | `VERIFIED / OPEN` |
| Integrity | 源 Storage 有 6 个对象未被任何档案引用 | 直接删除会破坏原始证据，直接公开会制造孤立媒体 | 保留为非公开迁移证据；production 未删除、未公开且未建立虚假关联 | `VERIFIED EXCEPTION` |
| Source | 兰纳旧仓库存在未提交 FAM 扩充 | 直接复制会把未审核内容混入线上基线 | 不改脏工作区；线上行为为基线，新增内容走独立审核 | `OBSERVED` |
| Release | Projects T3 涉及 Worker、D1、R2 与旧 Vercel | 错序切换会失去回滚入口 | D1/R2 → Worker → production 验收 → 旧 Vercel 308 已按序完成；两个旧运行版本保留 | `VERIFIED` |
| Time | 近期活动在结束时刻转入右侧时间线和 Event Museum | 错误时区会提前或延后状态切换 | 目录强制 ISO offset；开始、结束、结束后 24 小时固定测试时钟和实时 production 招募态均通过 | `VERIFIED` |
| Media | 三张近期活动海报进入版本化 R2 | 原始抓取进 Git 或路径过宽会破坏内容与公开边界 | production 同域路由逐张回读大小与 SHA-256；只开放目录精确白名单 GET/HEAD | `VERIFIED` |
| Time | 《牛来》活动于 2026-08-28 16:00 开始、20:00 结束 | 发布后状态验收窗口较短；需区分进行中与已完成 | production 发布时仍按 8 月 28 / 29 / 30 顺序展示；固定时钟覆盖开始、结束与 24 小时保障边界 | `VERIFIED` |
| Source | #32 分享会推文/原海报写 09-05，内容负责人更正为 09-06 | 文字与图像日期冲突会误导参与者 | 官网目录使用 09-06；发布版海报只替换日期面板并验证 QR 载荷不变 | `VERIFIED` |
| Time | #32 两场校内工坊未公开完整时段 | 伪造结束时间会把未知事实写成精确安排 | 展示文案显式标记未知；生命周期只使用覆盖当天的保守边界，且两场现均已完成 | `UNKNOWN / BOUNDED` |
| Media | #32 两场 AI+3D 共用同一篇推文 | 以文章 URL 去重可能误删一个真实活动 | 独立活动 ID/海报/期次；单元测试固定同 URL 保留两条 Event Museum 记录 | `VERIFIED` |

## Implementation Notes

- 中文为默认无前缀路由，英文预留 `/en/*`。
- D1 是身份、角色、内容、审计和反馈的运行数据源；R2 提供版本化公共媒体。
- 仓库 Markdown 只保存固定政策、架构、协作和发布记录，不复制运营内容。
- 公共 API 必须使用字段白名单；权限始终在服务端校验。
- Photo Museum v1 公共目录只保存展示字段；原始 HEIC/JPEG、本机路径、人物身份和授权材料继续留在私有素材边界。
- Photo Museum v2 按七条轨道分配完整目录，不让每条轨道重复 528 张；v1 保留为不删除的回滚版本。
- Projects v1 使用仓库内类型化公开目录；不新增 D1、公共 API、图片资产或兰纳项目站改动。
- Projects v0.3 使用显式模块注册和路由级延迟加载；中文无前缀，英文 `/en`，泰文 `/th`。
- 第 26 期迁移后只读；D1 保存完整记录与内部权利状态，公共客户端只收到 `published + cleared` 白名单投影。
- 原始 Supabase 导出、Storage、Secret、个人信息和授权材料必须留在仓库外受控目录。
- 近期活动由 `ActivityDefinition` 审核目录驱动；请求时按 `startsAt` / `endsAt` 投影为即将、进行中、已完成三态。完成后立即进入右侧时间带与 Event Museum；右侧默认最近 5 场，并保证结束未满 24 小时的活动继续可见。
- 154 个被档案引用的 Storage 路径按 SHA-256 去重为 148 个对象；20 个重复引用的线上站点档案图片去重为 10 个对象，D1 仍保留全部 174 个图片角色与顺序关联。6 个源端孤立对象不进入公共 R2 投影。

## Validation Log

- 2026-12-24 · [任务 #63](https://github.com/CMI-Community/Website/issues/63) · [正面模型](./experiments/EXP-2026-002-liquid-glass.md) · [光纹与版式](./experiments/EXP-2026-003-glass-current.md) · 在 [页面层级与导航](https://github.com/CMI-Community/Website/pull/87) 的基础上验证首页玻璃、单行字标和联系入口。正式运行版本以发布登记为准。

| Date | Check | Result | Notes |
| --- | --- | --- | --- |
| 2026-09-29 | #39 公众号、媒体、CI 与 staging | `VERIFIED / CORRECTED` | 两篇公众号原文已核对；两张 1024×1536 WebP 已上传 staging R2 并回读哈希一致；`npm run check`、PR #40 required CI 与 staging 部署均通过。远端完整跑次保留旧 Photo Museum 导航/媒体时序记录；收束为 DOM 就绪和明确滚动后相关双视口专项 6/6 通过。真实浏览器在 1440/390 无溢出且 0 console errors/warnings |
| 2026-09-29 | [v0.3.4 production deploy](https://github.com/CMI-Community/Website/actions/runs/36531344069) | `VERIFIED` | `main@2275689` 经受保护 Environment 发布 Worker `f4edae60…`，无 D1 migration；两张 production R2/正式域名海报回读一致，远端完整套件 23 passed / 5 skipped，1440/390 无溢出且 0 console errors/warnings |
| 2026-09-19 | [v0.3.3 production deploy](https://github.com/CMI-Community/Website/actions/runs/35425778758) | `VERIFIED` | `main@0be373b` 经受保护 Environment 发布 Worker `33f34d05…` / deployment `2fa9a6b2…`；无 D1 migration，健康接口为 production，`www` 308 保留 path/query |
| 2026-09-19 | v0.3.3 production R2 与浏览器 | `VERIFIED` | 三张版本化 WebP 的 R2/正式域名回读 SHA-256 与尺寸一致；完整远端套件 23 passed / 5 skipped；1440/390 活动状态、真实海报、无溢出与零控制台告警通过 |
| 2026-09-19 | #36 required CI 与 staging | `VERIFIED / CORRECTED` | CI run 35424648359 全绿；staging Worker `53896bd4…`。远端期望表漏三条活动的问题补齐后，活动定向 2/2、完整远端 23 passed / 5 skipped；Playwright CLI 在 1440/390 验证真实海报、状态、无横向溢出与 0 控制台告警 |
| 2026-09-19 | #36 公众号、媒体与本地门禁 | `VERIFIED / CORRECTED` | 三篇公众号事实已核对；三张 WebP 已上传 staging R2 并逐对象回读，SHA-256 与本地一致；首轮 CI 暴露 Vitest 公告后升级至 4.1.11，Node 24 production audit 为 0；`npm run check` 全绿（54 tests、16 表 D1 smoke、SSR 与 staging dry-run），Playwright 桌面/390px 为 17 passed / 3 skipped |
| 2026-09-04 | #32 本地完整检查 | `VERIFIED` | `npm run check` 全绿：公开边界、trace、类型、53 tests、16 表 D1 smoke、SSR build 与 staging dry-run 通过 |
| 2026-09-04 | #32 本地 Playwright 与双视口 | `VERIFIED` | 17 passed / 3 skipped；固定 09-04 时钟下 09-06 分享会在即将举行，两场 AI+3D 分别进入已完成和 Event Museum；1440×900 与 390×844 均无页面横向溢出 |
| 2026-09-04 | [#32 required CI](https://github.com/CMI-Community/Website/actions/runs/33832530123) | `VERIFIED` | foundation 全绿；依赖审计、公开边界、trace、类型、53 tests、D1、SSR、staging dry-run 与双视口浏览器通过 |
| 2026-09-04 | #32 staging 首轮远端套件 | `OBSERVED / CORRECTING` | 核心活动桌面/手机均通过；完整套件 21 passed / 5 skipped / 2 failed。旧兰纳详情首次点击早于独立页面 chunk 接管，1056 张旧照片 HEAD 回读在 360 秒超时；增加兰纳交互式重试并定向复测，不把首轮作为通过证据 |
| 2026-09-04 | #32 staging 最终远端验收 | `VERIFIED / RETRIED` | 兰纳详情修正后本地 3/3、staging 3/3；1056 张既有 Photo Museum 资产回读单项 1/1。新活动桌面/手机、真实 1024px 海报、共享推文两条独立记录、日期、状态和 Event Museum 通过；1440/390 均无整页溢出，干净会话 0 console warnings/errors、0 page errors |
| 2026-09-04 | [v0.3.2 production deploy](https://github.com/CMI-Community/Website/actions/runs/33838626209) | `VERIFIED` | `main@591f167` 经受保护 Environment 发布 Worker `587d15b1…`；无 D1 migration，健康接口为 production，`www` 308 保留 path/query |
| 2026-09-04 | v0.3.2 production R2 与浏览器 | `VERIFIED` | 三张版本化 WebP 的 R2/正式域名回读 SHA-256 一致；完整远端套件 23 passed / 5 skipped；1440/390 活动状态、真实海报、Event Museum、无溢出与零控制台告警通过 |
| 2026-08-08 | `v0.1.0-foundation` production smoke | `VERIFIED` | 10 passed，2 个共享生产写入探针按设计跳过 |
| 2026-08-08 | R2 公共海报资产 | `VERIFIED` | 180/180 可访问，公共目录不含内部字段 |
| 2026-08-08 | 身份初始化 | `VERIFIED` | 1 位管理员、1 份 profile、1 条身份初始化审计；bootstrap Secret 已删除 |
| 2026-08-08 | 三位一体结构与 PR 合同 | `VERIFIED` | T1/T2/T3、Dependabot、override、坏链接、状态、重复编号和公开边界自动测试通过 |
| 2026-08-08 | `npm run check` | `VERIFIED` | lint、trace、typecheck、19 tests、D1 migration、SSR build 和 Wrangler staging dry-run通过 |
| 2026-08-08 | PR #12 required CI | `VERIFIED` | trace gate、构建、dry-run、桌面与 390px smoke 全部通过；7 passed，1 skipped |
| 2026-08-10 | Photo Museum v1 资产处理 | `VERIFIED` | 27 个唯一记录、54 个 WebP、25 横图 + 2 竖图；公共目录无本机路径或内部字段 |
| 2026-08-10 | `npm run check` | `VERIFIED` | lint、trace、typecheck、24 tests、D1 migration、SSR build 和 staging dry-run 通过 |
| 2026-08-10 | staging deploy | `VERIFIED` | Worker `99d4ddd4-6ccc-4344-8f52-a273f040bd70`；根路径 200，production 未改动 |
| 2026-08-10 | staging Playwright | `VERIFIED` | 桌面与 390px 共 15 passed、3 skipped；54 个照片变体、海报/留言/OAuth 回归均通过 |
| 2026-08-10 | staging 视觉检查 | `VERIFIED` | 首屏七个社交入口、Photo 双轨与 Event Museum 在 1440×900 和 390×844 无横向溢出或导航重叠 |
| 2026-08-10 | Photo Museum v2 资产处理 | `VERIFIED` | 528 个唯一记录、1056 个 WebP；298 横图 + 229 竖图 + 1 方图；方向、实际尺寸、比例和公开字段通过 |
| 2026-08-10 | `npm run check` | `VERIFIED` | lint、公开边界、trace、typecheck、25 tests、D1 migration、SSR build 和 staging dry-run 通过 |
| 2026-08-10 | staging deploy | `VERIFIED` | Worker `796915a9-f000-4e8c-b321-411f5b9a1e61`；`photo-museum/v2` 完整目录已上传；production 未改动 |
| 2026-08-10 | staging Playwright | `VERIFIED` | 桌面与 390px 共 15 passed、3 skipped；1056 个照片入口、全屏浏览、导航、Event Museum、海报/留言/OAuth 回归通过 |
| 2026-08-10 | staging 视觉检查 | `VERIFIED` | 1440×900 与 390×844 的字号/字距、Logo 五色模糊色场、七轨密集照片墙、吸顶导航无溢出；控制台 0 errors / 0 warnings |
| 2026-08-10 | production 人工批准 | `VERIFIED` | 内容负责人确认第二版无问题，明确要求立即发布为 `cmi.community` 首页 |
| 2026-08-10 | production R2 | `VERIFIED` | `photo-museum/v2` 的 1056 个 WebP 完整上传，目录最后发布并与本地逐字节一致 |
| 2026-08-10 | production deploy | `VERIFIED` | [GitHub production Environment run](https://github.com/CMI-Community/Website/actions/runs/31362512317) 成功；Worker `bbfff480-23cc-49cc-8ccb-f883cb38983a` |
| 2026-08-10 | production Playwright | `VERIFIED` | 桌面与 390px 共 15 passed、3 skipped；1056 个照片入口、全屏浏览、导航、Event Museum、海报/留言/OAuth 回归通过 |
| 2026-08-10 | production 域名与视觉 | `VERIFIED` | 根路径连续 15 次直接 200；`www` 308 保留 path/query；390×844 首屏/照片墙正常，控制台 0 errors / 0 warnings |
| 2026-08-11 | v0.2.1 完整检查与 PR CI | `VERIFIED` | 本地 `npm run check`、7 passed / 1 skipped E2E、0 production 漏洞；PR #17 required CI 通过并合并 |
| 2026-08-11 | v0.2.1 production 发布 | `VERIFIED` | Worker `d5703143-aeb3-4676-9f07-6c42e860fe92`；首页和档案均为新小红书短链，production Playwright 15 passed / 3 skipped |
| 2026-08-27 | #20 本地完整检查 | `VERIFIED` | `npm run check` 通过：lint、公开边界、trace、typecheck、28 tests、D1 migration、SSR build 与 staging dry-run |
| 2026-08-27 | #20 本地 Playwright | `VERIFIED` | 桌面与 390×844 共 9 passed、1 skipped；两处 Projects 菜单、键盘焦点、外部点击、Museum 与社交入口回归通过 |
| 2026-08-27 | #20 本地视觉检查 | `VERIFIED` | 1440×900 与 390×844 的首屏/吸顶面板均在视口内，字体、纸张色与细边框一致；控制台 0 errors / 0 warnings |
| 2026-08-27 | [PR #21 required CI](https://github.com/CMI-Community/Website/actions/runs/33056144969) | `VERIFIED` | 首次被新增 nanoid 公告拦下；补丁更新后 foundation 1m39s 通过，production dependency audit 为 0 vulnerabilities |
| 2026-08-27 | [#20 staging deploy](https://github.com/CMI-Community/Website/actions/runs/33056362208) | `VERIFIED` | staging Worker `1e15bae5-6bdf-4755-b7ea-bc50584badc5`；production job 未运行；上一 staging 版本 `c1d868da-f541-4bb8-9cf4-11a3c99c65a2` 可回滚 |
| 2026-08-27 | #20 staging Playwright | `VERIFIED` | 桌面与 390×844 共 17 passed、3 skipped；1056 个 Photo Museum WebP、Projects、Museum、社交、海报、OAuth 与反馈路径通过 |
| 2026-08-27 | #20 staging 视觉检查 | `VERIFIED` | 1440×900 首屏与 390×844 首屏/吸顶菜单无越界；新浏览器会话控制台 0 errors / 0 warnings |
| 2026-08-27 | #22 Supabase 迁移基线 | `VERIFIED` | 源项目恢复健康；36 条公开档案、160 个 Storage 对象、150,120,950 字节；表写权限撤销且旧提交函数返回 410，Pattern Garden 未改动 |
| 2026-08-27 | #22 源媒体受控导出 | `VERIFIED` | 160/160 对象完整下载；总字节 150,120,950；全部 ETag 与本地 MD5 一致并生成 SHA-256；识别 6 个源端孤立对象，未删除或公开 |
| 2026-08-27 | #22 线上代码基线 | `VERIFIED` | Vercel production 别名指向部署 `dpl_3ZTaLWQoe9xWdEAcwwnt3mQ1FFok`，提交为 `8714afac`；独立快照共 59 个站点媒体文件、约 68MB |
| 2026-08-27 | #22 平台 PR 本地完整检查 | `VERIFIED` | `npm run check` 通过：公开边界、trace、typecheck、38 tests、16 表 D1 smoke、SSR build 和 staging dry-run |
| 2026-08-27 | #22 兰纳本地 D1/R2 迁移 | `VERIFIED` | 36 条档案、158 个媒体对象、174 个关联；14 cleared / 22 research_only；R2 217/217 对象、217,384,137 字节回读 SHA-256 一致 |
| 2026-08-27 | #22 兰纳本地 Playwright | `VERIFIED` | 桌面与 390×844 共 13 passed、3 skipped；规范路由、三语、回顾、只读档案、焦点、无溢出与 1080×1350 PNG 导出通过 |
| 2026-08-27 | #22 兰纳本地视觉对照 | `VERIFIED` | 1440×900 首屏与线上基线布局一致；390×844 档案和泰文回顾无横向溢出，局部样式未污染官网首页 |
| 2026-08-27 | [PR #24 前三次 CI](https://github.com/CMI-Community/Website/actions/runs/33075153499) | `OBSERVED / CORRECTED` | 首次正文未采用 T3 模板；第二次 Linux 类型检查发现 `archive/` 忽略规则漏源文件；第三次进入浏览器阶段后发现空库 SVG 测试图可展示但不能稳定触发 Canvas 下载，且共享负载下手机流程撞到 30 秒。功能目录已更名，测试图改为确定性 PNG，三语流程上限统一为 60 秒 |
| 2026-08-27 | [PR #24 第四次 CI](https://github.com/CMI-Community/Website/actions/runs/33075641076) | `VERIFIED / STABILIZING` | required CI 全部通过：46 tests、D1、SSR、dry-run 与双视口浏览器成功；桌面三语流程有 1 次重试，定位为整页切换后点击早于客户端挂载。测试改为等待 `html[data-language]` 挂载信号后再操作 |
| 2026-08-27 | [PR #24 第五次 CI](https://github.com/CMI-Community/Website/actions/runs/33075982451) | `OBSERVED / CORRECTED` | 非浏览器阶段全部通过；媒体密集项目页的 metadata 测试在共享负载下等待所有图片/视频 `load` 超过 30 秒，功能断言尚未开始。项目测试改为以 SSR `domcontentloaded` 为导航完成条件，媒体本身由独立自然尺寸、下载和 R2 哈希断言覆盖 |
| 2026-08-27 | [PR #24 第六次 CI](https://github.com/CMI-Community/Website/actions/runs/33076829409) | `OBSERVED / CORRECTED` | 非浏览器阶段全部通过；13 项浏览器中 12 项通过。390px 英文切换已开始导航，但 URL 断言仍使用默认 5 秒并在 `DOMContentLoaded` 前超时，首次与重试一致；语言切换现与其它项目导航使用同一 15 秒 SSR 完成条件 |
| 2026-08-27 | [PR #24 第七次 CI](https://github.com/CMI-Community/Website/actions/runs/33077262715) | `VERIFIED` | required CI 全部通过，浏览器为 13 passed / 3 skipped、无重试；依赖审计、追踪、46 tests、D1、SSR 与 staging dry-run 均通过 |
| 2026-08-27 | #22 staging D1 导入 | `VERIFIED / CORRECTED` | 36 entries、158 media、174 associations、14 cleared / 22 research_only、1 import、零缺图和外键异常；真实重放发现并修复审计 ID 幂等缺口，同一新 SQL 连续两次成功 |
| 2026-08-27 | #22 staging R2 同步 | `VERIFIED` | 217 objects、217,384,137 bytes；上传后回读及独立 verify-only 均为 217/217，manifest `d7889bf9…` |
| 2026-08-27 | [PR #24 合并与 staging 部署](https://github.com/CMI-Community/Website/actions/runs/33079144985) | `VERIFIED` | merge `72b1b586`；staging Worker `ffea982c-584e-4983-8d55-2b52d201d98b`，production job skipped，Issue #22 open |
| 2026-08-27 | #22 staging 首轮远端全套 | `OBSERVED / CORRECTING` | 20 passed / 5 skipped / 1 failed；唯一失败为导出点击早于客户端挂载，其余项目与官网回归通过；已增加挂载信号等待 |
| 2026-08-27 | #22 staging 最终远端全套 | `VERIFIED` | 导出专项 3/3；完整套件 21 passed / 5 skipped，桌面与 390px 项目、官网和 R2 路径无回归 |
| 2026-08-27 | #22 staging 目视验收 | `VERIFIED` | 1440×900 项目首屏、390×844 档案、泰文回顾和首页 Projects 面板均正确；四视图 `scrollWidth === clientWidth` |
| 2026-08-27 | [旧站 Draft PR #1](https://github.com/CMI-Community/lanna-museum-day-chiang-mai/pull/1) | `VERIFIED / NOT DEPLOYED` | 从线上提交 `8714afac` 建立干净分支；9 条三语与回顾永久跳转规则、cutover tests 2/2、Sites tests 4/4、production build 与 diff check 通过；旧 Vercel production 未改变 |
| 2026-08-27 | [Draft PR #25 required CI](https://github.com/CMI-Community/Website/actions/runs/33080710778) | `VERIFIED` | foundation 3m09s 全绿；46 tests、D1、SSR、staging dry-run 与桌面/390px 浏览器 13 passed / 3 skipped |
| 2026-08-27 | #26 staging R2 海报 | `VERIFIED` | `activities/waytoagi/27-improv-ai-shortfilm/v1/poster.webp` 回读为 361,972 字节，SHA-256 `37f8b7ac…e71e42c`；production R2 未写入 |
| 2026-08-27 | #26 本地完整检查 | `VERIFIED` | `npm run check` 通过：lint、公开边界、trace、typecheck、50 tests、16 表 D1 smoke、SSR build 与 staging dry-run |
| 2026-08-27 | #26 本地 Playwright 与目视 | `VERIFIED` | 桌面与 390×844 为 17 passed / 3 skipped；两级 Projects、27/26 期次、近期海报、3D、放大、焦点、减少动画、Event Museum 和无横向溢出通过；控制台无 errors / warnings |
| 2026-08-27 | [Draft PR #27 required CI](https://github.com/CMI-Community/Website/actions/runs/33084658539) | `VERIFIED` | foundation 2m50s 全绿；50 tests、D1、SSR、staging dry-run 与桌面/390px浏览器 17 passed / 3 skipped |
| 2026-08-27 | #26 staging Worker 与媒体 | `VERIFIED` | Worker `b90d343c-3ea8-49fc-8ef5-e321188bdea7`；海报入口 200 `image/webp`、immutable、SHA-256 `37f8b7ac…e71e42c`；production 与旧站保持 200 |
| 2026-08-27 | #26 staging Playwright 与目视 | `VERIFIED` | 23 passed / 5 skipped；桌面/390px 两级菜单、真实海报、放大层、三语兰纳、Photo 1056 变体、Event 180 条、身份和反馈通过；控制台 0 errors / 0 warnings |
| 2026-08-28 | 《牛来》公众号与 staging R2 | `VERIFIED` | 真实浏览器核实 8 月 28 日 16:00–20:00；941×1672 WebP 为 337,210 字节，staging R2 上传回读 SHA-256 `4d022246…af6dfc` 一致，production 未写入 |
| 2026-08-28 | 《牛来》本地目录与双视口 | `VERIFIED` | `npm run check` 全绿；Playwright 桌面/390px 为 17 passed / 3 skipped；8 月 28 日在左、8 月 30 日在右，手机 Projects 与页面均无横向溢出 |
| 2026-08-28 | [《牛来》PR CI 与 staging](https://github.com/CMI-Community/Website/actions/runs/33126046778) | `VERIFIED` | required CI 通过；Worker `8aee0ea9…`；远端 23 passed / 5 skipped，同域海报哈希、双视口顺序、放大层、390px 和零控制台告警通过 |
| 2026-08-28 | 新云南市场义卖本地目录与媒体 | `VERIFIED` | 公众号原文、1024×1535 WebP、staging R2 回读哈希、`npm run check` 与桌面/390px 17 passed / 3 skipped 均通过；production 未改变 |
| 2026-08-28 | [新云南市场义卖 PR CI 与 staging](https://github.com/CMI-Community/Website/actions/runs/33129773926) | `VERIFIED` | required CI 通过；Worker `8c62debd…`；远端 23 passed / 5 skipped，三期排序、义卖同域海报哈希、桌面/390px 滑动与放大层、焦点、无溢出和零控制台告警通过 |
| 2026-08-28 | v0.3.0 production D1/R2 | `VERIFIED` | D1 为 36 entries / 158 media / 174 associations / 1 import，14 cleared / 22 research_only，重复导入幂等且外键正常；R2 217/217 双重回读，三张活动海报公开哈希一致 |
| 2026-08-28 | [v0.3.0 production deploy](https://github.com/CMI-Community/Website/actions/runs/33132639117) | `VERIFIED` | `main@6cdff7dd` 经 protected Environment 发布 Worker `07a64070-bf94-4d55-96c1-493a1c9aaec4`，健康接口为 production |
| 2026-08-28 | v0.3.0 production Playwright 与目视 | `VERIFIED` | 最终 23 passed / 5 skipped；1440×900 与 390×844 的三期顺序、3D、放大、焦点、Projects、三语兰纳、14 条公开档案、Museum 与无溢出通过，新会话控制台 0 errors / 0 warnings |
| 2026-08-28 | [#29 required CI](https://github.com/CMI-Community/Website/actions/runs/33141442712) | `VERIFIED` | foundation 2m00s 全绿；52 tests、D1、SSR、staging dry-run 与桌面/390px 浏览器 17 passed / 3 skipped |
| 2026-08-28 | [#29 staging deploy](https://github.com/CMI-Community/Website/actions/runs/33141592425) | `VERIFIED` | Worker `260d52a9-a7a9-494a-8cdb-288b0639f28a`；无 D1 migration，production job 未运行 |
| 2026-08-28 | #29 staging 首轮远端套件 | `OBSERVED / RETRIED` | 三 worker 并发同时回读 Photo Museum 大量媒体时出现 socket hang up、hydration 和导航超时；SSR 与真实页面可返回，失败跨兰纳、Projects、Photo 与时间线，不作为通过证据 |
| 2026-08-28 | #29 staging 最终远端套件与目视 | `VERIFIED` | 单 worker 顺序运行 23 passed / 5 skipped；1440×900 与 390×844 连续时间带、空的已完成分组、Projects 和 Museum 正常，控制台 0 errors / 0 warnings |
| 2026-08-28 | [#29 final CI 与 staging](https://github.com/CMI-Community/Website/actions/runs/33143044968) | `VERIFIED` | package 0.3.1 的 required CI 全绿；branch staging Worker `8bf8424d…`、目标用例 6/6，合并后 main staging 继续成功；D1 均无迁移 |
| 2026-08-28 | [v0.3.1 production deploy](https://github.com/CMI-Community/Website/actions/runs/33143337095) | `VERIFIED` | `main@fd0c945e` 经 protected Environment 发布 Worker `b072eaae-fb4a-457e-ba63-5420f799ee7f`；健康接口为 production，上一 Worker `07a64070…` 为回滚点 |
| 2026-08-28 | v0.3.1 production Playwright 与目视 | `VERIFIED / RETRIED` | 完整套件 21 passed / 5 skipped / 2 桌面冷加载超时；相同两项随后连续 6/6 通过。1440×900 与 390×844 时间线、三期顺序、Museum、Projects 和无溢出通过，控制台 0 errors / 0 warnings |
| 2026-08-28 | [旧站 PR #1 与 Vercel cutover](https://github.com/CMI-Community/lanna-museum-day-chiang-mai/pull/1) | `VERIFIED` | merge `3f37b25b`；候选版先验证 9 条 308 与静态资产 200，再提升 `dpl_9TgfGckPLhTSnieL5XVioePGNLNd`；中英泰首页/回顾最终均为 CMI 200 |

## Recent Updates

- 2026-09-29 13:45 Asia/Bangkok：v0.3.4 已正式上线。[PR #40](https://github.com/CMI-Community/Website/pull/40) 合并为 `main@2275689`；production R2 两张海报的直接回读与正式域名回读均与上传前 SHA-256、字节数和 1024×1536 尺寸一致。受保护 [production run 36531344069](https://github.com/CMI-Community/Website/actions/runs/36531344069) 发布 Worker `f4edae60-8657-43a1-9649-6cc893f7fcf1`，D1 无迁移。正式域名完整远端套件 23 passed / 5 skipped；1440×1200 与 390×844 真实浏览器确认标题、公众号链接、海报自然尺寸和无溢出，控制台 0 errors / 0 warnings。健康接口为 production，`www` 308 保留 path/query，直接回滚点为上一 Worker `33f34d05-7dc0-4fd1-bb15-02cd19e715cb`。
- 2026-09-29 12:52 Asia/Bangkok：[PR #40](https://github.com/CMI-Community/Website/pull/40) required CI 全绿，[staging run 36525212516](https://github.com/CMI-Community/Website/actions/runs/36525212516) 发布 Worker `1dc7a8bf-9bac-4bdb-b562-48df2ad02e41`，D1 无迁移。远端新活动标题、时间、公众号链接和两张 1024×1536 海报通过。旧 Photo Museum 在媒体密集冷加载下暴露横向固定导航 DOM 重建、hash 滚动和整页 `load` 时序；收束为 `domcontentloaded`、原生链接激活和明确目标滚动后，关联桌面/390px 专项 6/6 通过。Playwright CLI 双视口确认页面无溢出、控制台 0 errors / 0 warnings。准备合并并发布 production。
- 2026-09-29 12:01 Asia/Bangkok：创建 [#39](https://github.com/CMI-Community/Website/issues/39) 与 `codex/39-talk13-cultural-night`。公众号原文确认 09-26《把清迈过成家》实际为 CMI TALK #13，现有 #14 记录按同一活动原位纠错；10-04 17:30–19:30 的大人纪录片放映与 5–12 岁“小小文化家”为同场双路线，新增一条活动记录。两张总览海报优化为 1024×1536 WebP 并上传 staging R2，回读 SHA-256 与本地一致。`npm run check` 全绿；Playwright 首轮媒体密集首页等待全部图片 `load` 发生桌面冷加载超时，活动路径单 worker 2/2，改用 `domcontentloaded` 后完整双视口 17 passed / 3 skipped。production 尚未改变。
- 2026-09-19 13:20 Asia/Bangkok：v0.3.3 已正式上线。[PR #37](https://github.com/CMI-Community/Website/pull/37) 合并为 `main@0be373b`；main Foundation CI 与 staging 均成功，受保护 [production run 35425778758](https://github.com/CMI-Community/Website/actions/runs/35425778758) 发布 Worker `33f34d05-7dc0-4fd1-bb15-02cd19e715cb`。三张 production R2 新对象经直接回读和正式域名回读，SHA-256 与尺寸均和上传前一致；production 单 worker 完整套件 23 passed / 5 skipped，1440×900 与 390×844 无横向溢出、0 console warnings/errors。健康接口为 production，`www` 308 保留 path/query；上一 Worker `587d15b1…` 为直接回滚点。
- 2026-09-19 12:59 Asia/Bangkok：[PR #37 required CI](https://github.com/CMI-Community/Website/actions/runs/35424648359) 2m53s 全绿后，branch 候选部署为 staging Worker `53896bd4-6ed5-46e0-bf57-2227c64fb8f0`，上一 Worker `e4f9ef51…` 保留为回滚点，D1 无 migration。首轮远端活动用例正确看到 2 张活动卡，但测试期望仍只有 v0.3.2 的六条目录记录，因此以 expected 0 / actual 2 失败；停止随后 1056 图回读，不把中断计为产品失败。补齐 staging 期望表后活动双视口 2/2、完整单 worker 套件 23 passed / 5 skipped。独立 Playwright CLI 会话在 1440×900 与 390×844 确认冰皮月饼与 CMI TALK 即将举行、食天然已完成，三张新海报自然宽度 1024，页面无横向溢出，0 console warnings/errors。
- 2026-09-19 12:40 Asia/Bangkok：[PR #37 首轮 CI](https://github.com/CMI-Community/Website/actions/runs/35424319438) 在 `npm audit --omit=dev` 发现 Vitest 4.1.10 / `@vitest/mocker` 的 GHSA-82fw-gwwq-j7x9 后停止，尚未进入功能测试。首次使用本机默认 Node 22/npm 10 更新依赖时触发 npm Arborist `edgesOut` 内部错误，没有产生文件变更；切换仓库指定 Node 24/npm 11 后精确升级 Vitest 4.1.11，production audit 为 0 vulnerabilities。完整 `npm run check` 与双视口 Playwright 重新通过，准备提交安全补丁并重跑 CI。
- 2026-09-19 12:31 Asia/Bangkok：创建 [#36](https://github.com/CMI-Community/Website/issues/36) 与 `codex/36-september-community-activities`。三篇公众号原文已核实标题、发布时间、活动日期、时段和公开参与条件；三条独立记录进入审核目录并由固定 09-19 15:00 时钟验证食天然已完成、冰皮月饼进行中、CMI TALK 即将举行。三张仓库外 WebP 已写入 staging R2 的独立版本化路径，回读 SHA-256 分别为 `54feaf2c…b9e2a`、`376115b8…14b4`、`dcd38d09…fff8`；`npm run check` 全绿，本地双视口 Playwright 17 passed / 3 skipped。production 仍为 v0.3.2 / Worker `587d15b1…`，尚未改变。
- 2026-09-04 12:10 Asia/Bangkok：v0.3.2 已正式上线。PR #33 合并为 `main@591f167`；main CI 与 staging run 均成功，受保护 [production run 33838626209](https://github.com/CMI-Community/Website/actions/runs/33838626209) 发布 Worker `587d15b1-1d00-4990-88b7-c6be6ca459dd`。三张 production R2 新对象经直接回读和正式域名回读，SHA-256 均与上传前一致；健康接口为 production，`www` 308 保留 path/query。production 单 worker 完整套件 23 passed / 5 skipped；1440×900 与 390×844 显示 09-06 分享会为唯一即将活动、两场 AI+3D 各自进入已完成和 Event Museum，三张真实海报尺寸正确、页面无溢出，0 console warnings/errors、0 page errors。回滚点为 Worker `b072eaae…`，进入 Release Record / GitHub Release 归档。
- 2026-09-04 11:18 Asia/Bangkok：staging 最终远端验收完成。兰纳详情用交互式重试替代“父级语言 effect 已运行即代表独立页面 chunk 已接管”的错误假设，本地与 staging 各连续 3/3 通过；首轮超时的 1056 张既有 Photo Museum 资产回读单项 1/1 通过。干净 Chromium 在 1440×900 与 390×844 均显示 09-06 分享会为唯一即将活动、09-02 AI+3D 为最近已完成且 08-26 第一期仍作为第五张保障显示；三张新海报自然宽度 1024，桌面 1440/1440、手机 390/390，0 console warnings/errors、0 page errors。目视确认分享会海报已显示“9月6日（周日）”。production 尚未改变。
- 2026-09-04 11:02 Asia/Bangkok：[PR #33](https://github.com/CMI-Community/Website/pull/33) 提交 `095999a` 的 required CI 全绿后，发布 staging Worker `c3e289a3-dc68-4aa8-be9a-0630d5c7900d`，上一 staging Worker `243c1d81…` 为回滚点。首轮远端套件的两组活动用例均通过；完整结果 21 passed / 5 skipped / 2 failed，失败是旧兰纳详情独立 chunk 尚未接管时首击被吞，以及批量回读 1056 张旧照片达到 360 秒网络超时。已将兰纳用例改为在 15 秒内验证最终可交互，而非假定语言 provider 挂载就代表页面 chunk 已接管；准备重跑 required CI 与 staging 定向路径。production 尚未改变。
- 2026-09-04 10:34 Asia/Bangkok：#32 本地门禁完成。`npm run check` 全绿（53 tests、16 表 D1 smoke、SSR 与 staging dry-run），Playwright 桌面/390px 为 17 passed / 3 skipped；固定 09-04 时钟下分享会为唯一即将活动，两场 AI+3D 保持独立并进入已完成与 Event Museum，双视口 `scrollWidth === clientWidth`。页面未改动 Poster Wall 控件；额外诊断看到的 range-input hydration style 提示来自该既有区块且不影响本轮页面、required E2E 或布局验收，将以干净 staging 会话再次确认。
- 2026-09-04 10:10 Asia/Bangkok：创建 [#32](https://github.com/CMI-Community/Website/issues/32) 与 `codex/32-september-activity-batch`。第一篇公众号正文核实后采用内容负责人更正的 09-06；第二篇由公开 HTML 元数据核实标题、发布时间、09-02 13:30、蒙福学校高中年级和校内活动。三条活动已进入统一目录；两场 AI+3D 共享详情链接但保留独立 ID/海报/期次，并新增同 URL 不去重测试。三张 1024×1536 WebP 已上传 staging R2，回读 SHA-256 分别为 `ad1e21da…e199`、`7cabadf9…b390`、`47390616…db6`；分享会 QR 在原图、修正版 PNG、WebP 三次解码载荷一致。production 尚未改变。
- 2026-08-28 12:10 Asia/Bangkok：v0.3.1 已正式上线。PR #30 合并为 `main@fd0c945e`，受保护 [production run 33143337095](https://github.com/CMI-Community/Website/actions/runs/33143337095) 发布 Worker `b072eaae-fb4a-457e-ba63-5420f799ee7f`；D1 无迁移、R2 无写入。production 健康与 `www` 308 正常；完整远端套件 21 passed / 5 skipped，2 条桌面冷加载超时随后各 3/3 通过。1440×900 与 390×844 目视确认三期位于左侧、NOW 和右侧空状态正确、无横向溢出，控制台 0 errors / 0 warnings。回滚点为上一 Worker `07a64070…`，进入 48 小时观察。
- 2026-08-28 11:48 Asia/Bangkok：内容负责人明确要求发布到正式环境。当前仓库只有一个 worktree；PR #30 头提交 `569439bf` 相对最新 `main@086178fe` 仅前进两条本轮提交，工作区干净、required CI 全绿、staging 远端 23 passed / 5 skipped。production 当前健康且 Worker 为 `07a64070-bf94-4d55-96c1-493a1c9aaec4`，锁定为直接回滚点；本轮不迁移 D1、不写 R2。package 版本升至 0.3.1，准备重新通过最终 CI / staging 后合并并走受保护 production 发布。
- 2026-08-28 11:35 Asia/Bangkok：[Draft PR #30](https://github.com/CMI-Community/Website/pull/30) required CI 全绿；staging Worker `260d52a9-a7a9-494a-8cdb-288b0639f28a` 从 `314169bb` 发布，D1 无迁移、production 未运行。首轮三 worker 远端套件因并发回读 Photo Museum 发生跨页面网络超时；改用单 worker 顺序重跑后完整 23 passed / 5 skipped。staging 1440×900 与 390×844 目视确认三张即将活动、NOW、已完成空状态、无页面溢出和控制台 0 errors / 0 warnings。等待用户验收，production 尚未获批准。
- 2026-08-28 11:18 Asia/Bangkok：#29 本地实现与验收完成。新增三态活动投影和双侧连续时间带，Event Museum 归档边界从开始时刻改为结束时刻；桌面短轨道居中，390px 保持同一分组顺序与快捷定位。`npm run check` 全绿；Playwright 在清理 15 小时旧开发服务后由干净临时服务运行，结果为 17 passed / 3 skipped；真实浏览器桌面、手机、已完成放大层和控制台目视通过。下一步为 Draft PR、required CI 与 staging，production 未改变。
- 2026-08-28 10:54 Asia/Bangkok：用户确认把近期活动改为连续时间带，左侧为即将/进行中，右侧为已完成，中间以 NOW 分隔；两组由近到远，左侧最多 5 场，右侧默认 5 场并优先保证每场结束后至少 24 小时可见。创建 [#29](https://github.com/CMI-Community/Website/issues/29) 与 [ADR 0009](./adr/0009-recent-activity-timeline.md)，ADR 0008 标记为 Superseded；分支为 `codex/29-recent-activity-timeline`。本轮不改 D1/R2/公共 API，production 尚未获发布批准。
- 2026-08-28 08:49 Asia/Bangkok：v0.3.0 已正式上线。production D1/R2 依序完成幂等导入与双重回读；受保护 [run 33132639117](https://github.com/CMI-Community/Website/actions/runs/33132639117) 从 `main@6cdff7dd` 发布 Worker `07a64070-bf94-4d55-96c1-493a1c9aaec4`。最终 production Playwright 23 passed / 5 skipped，桌面与 390px 真实浏览器确认三期顺序、横向滑动、3D、放大层、焦点、两级 Projects、三语兰纳、Museum 和 14 条公开档案，无横向溢出或持续控制台告警。旧站 PR #1 合并后先验证候选部署，再提升 Vercel `dpl_9TgfGckPLhTSnieL5XVioePGNLNd`；六个旧入口最终均落到 CMI 200，旧静态资产保持 200。CMI 回滚 Worker 为 `d5703143…`，旧站回滚部署为 `dpl_3ZTa…`，进入 48 小时观察。
- 2026-08-28 07:54 Asia/Bangkok：内容负责人明确确认 staging 可以推送正式版。发布源锁定为当前 stacked PR #25 / #27；production Worker 回滚点为 `d5703143-aeb3-4676-9f07-6c42e860fe92`，package 版本升至 0.3.0。22 条 `research_only` 继续服务端隐藏、6 个孤立源对象继续排除，production 发布不会扩大公开范围。Release Record 只能在真实发布后标记 `Released`，将在 production 验收后补齐；下一步完成最终 CI/合并，再同步 production D1/R2 和三张活动海报。
- 2026-08-28 07:38 Asia/Bangkok：提交 `e62a612` 的 required CI 全绿后，仅发布 staging Worker `8c62debd-80bc-458f-874a-49c7bd5efcfd`。义卖同域海报回读为 337,432 字节，SHA-256 `ef9a2aae…b2a6d2`；远端 Playwright 最终 23 passed / 5 skipped。1440×900 与 390×844 真实浏览器确认《牛来》→ 新云南市场义卖 → 第 27 期从左到右，手机可横向滚到三张海报；义卖放大层、日期时间、详情外链、Escape 焦点恢复、Projects 面板、390/390 无溢出和控制台 0 errors / 0 warnings 均通过。production 与旧 Vercel 未改变，进入内容负责人 staging 验收。
- 2026-08-28 07:27 Asia/Bangkok：公众号自动提取触发验证码，按技能要求改用真实浏览器核实“8月29日｜ 清迈新云南市场 CMI 社区义卖 #1”、07:00–12:00、清迈新云南市场、二手书籍与 3D 打印玩具。用户原图在仓库外优化为 337,432 字节 WebP，上传 staging R2 后回读 SHA-256 `ef9a2aae…b2a6d2` 一致。统一目录和 E2E 已扩展为三期动态期望，当前按 8 月 28/29/30 日从左到右，并逐期在开始时刻进入 Event Museum；`npm run check` 全绿，本地 Playwright 为 17 passed / 3 skipped，准备提交现有 Draft PR #27。
- 2026-08-28 06:29 Asia/Bangkok：提交 `c1ecb17` 推送 Draft PR #27，required CI 2m06s 全绿后仅发布 staging Worker `8aee0ea9-97b5-42d5-8c8f-03be02a2bc5e`。同域《牛来》海报返回 200 `image/webp`、immutable，SHA-256 `4d022246…af6dfc`；远端 Playwright 23 passed / 5 skipped。1440×900 与 390×844 目视确认《牛来》在左、第 27 期在右；手机可横向看到第二张，Projects 完整在视口内，页面 390/390 无溢出，放大层 Escape 焦点恢复，控制台 0 errors / 0 warnings。production 与旧 Vercel 未改变，进入内容负责人 staging 验收。
- 2026-08-28 06:21 Asia/Bangkok：《牛来》进入统一活动目录与本地 R2 fixture；单元测试固定两期按开始时刻从近到远，E2E 覆盖活动开始瞬间转入 Event Museum。两张手机卡片首次暴露活动区网格固有宽度把页面撑到 464px，已通过活动容器允许收缩并在窄屏隐藏重复地点标签修正；最终 `npm run check` 全绿，本地 Playwright 桌面/390px 为 17 passed / 3 skipped，准备提交 Draft PR #27 并等待 required CI 后仅更新 staging。
- 2026-08-28 06:12 Asia/Bangkok：用户要求加入 [CMI 吃饭俱乐部 #1 ·《牛来》观影](https://mp.weixin.qq.com/s/0Z1DTbX93zrAfwlCVxjzGg)，并明确近期活动按开始时间从近到远、从左到右。公众号自动提取触发验证码，按流程改用真实浏览器核实标题、2026-08-28 16:00–20:00、CMI Studio、限 10 人和共享食物机制。附图在仓库外优化为 337,210 字节 WebP，上传 staging R2 后回读哈希一致；开始更新审核目录和排序测试，production 不动。
- 2026-08-27 22:00 Asia/Bangkok：[Draft PR #27 required CI](https://github.com/CMI-Community/Website/actions/runs/33084658539) 全绿后，从提交 `8b48a06` 发布 staging Worker `b90d343c-3ea8-49fc-8ef5-e321188bdea7`。第 27 期同域 WebP 返回 200、immutable，远端 SHA-256 与源一致；完整远端 Playwright 23 passed / 5 skipped。1440×900 和 390×844 的首页、两级 Projects、真实海报与放大层目视通过，控制台 0 errors / 0 warnings。production 和旧 Vercel 保持原状，进入内容负责人 staging 验收。
- 2026-08-27 21:52 Asia/Bangkok：提交 `d9dec3a` 并创建 stacked [Draft PR #27](https://github.com/CMI-Community/Website/pull/27)，base 为 `codex/22-lanna-cutover`，使用 `Refs #26`；本地最终门禁仍为 50 tests、D1、SSR、dry-run 与 17 passed / 3 skipped。等待 required CI 后只发布 staging，production 和旧 Vercel 继续不动。
- 2026-08-27 21:49 Asia/Bangkok：完成 #26 本地实现与验收。第 27 期公开海报以版本化路径上传 staging R2 并回读核对 361,972 字节和 SHA-256；Projects 面板形成“一级系列 → 二级期次”单面板层级，第 27 期外链、第 26 期内链并列，Discord 降为普通末位入口。首页近期活动支持最多 5 条横向浏览、动态 3D、手机放大详情、焦点恢复和减少动画，达到开始时刻后请求级自动进入 Event Museum。`npm run check` 全绿，桌面/390px Playwright 17 passed / 3 skipped；production 未改变。
- 2026-08-27 21:31 Asia/Bangkok：用户要求弱化 Discord、明确 Projects“系列 → 期次”层级、新增第 27 期外链，并在首页增加最多 5 条可横向滑动、3D hover、点击放大的近期活动。公众号原文核实第 27 期为 2026-08-30 12:30–17:30（清迈时间）并取得公开海报；创建 [#26](https://github.com/CMI-Community/Website/issues/26) 与 [ADR 0008](./adr/0008-upcoming-activity-lifecycle.md)，采用代码审核式目录和请求时钟自动流转，不建设 CMS，production 门禁不变。
- 2026-08-27 21:13 Asia/Bangkok：Draft PR #25 的 [required CI](https://github.com/CMI-Community/Website/actions/runs/33080710778) 全绿；依赖审计、公开边界、T3 追踪、类型、46 tests、D1、SSR、staging dry-run 与桌面/390px 浏览器 13 passed / 3 skipped。PR 继续保持 Draft，Issue #22、CMI production 和旧 Vercel production 均保持未切换。
- 2026-08-27 21:09 Asia/Bangkok：[Draft PR #25](https://github.com/CMI-Community/Website/pull/25) 已建立并保持未合并；首次 CI 只因正文未使用固定 T3 标题被 traceability gate 拦截，现已按模板修正。在旧站线上提交 `8714afac` 的独立干净 worktree 创建 [Draft PR #1](https://github.com/CMI-Community/lanna-museum-day-chiang-mai/pull/1)，9 条三语与 `/recap` 永久跳转规则通过 2/2 cutover tests、4/4 Sites tests、production build 与 diff check；旧站脏工作区、CMI production、旧 Vercel production 均未改变。
- 2026-08-27 21:01 Asia/Bangkok：staging 导出专项连续 3/3 通过，完整远端套件最终为 21 passed / 5 skipped；三语、14 条公开档案、两处 Projects 菜单、Museum、社交、海报、权限、网络边界和 1080×1350 PNG 均通过。1440×900 中文项目及 390×844 档案、泰文回顾、首页菜单完成目视验收，四视图无横向溢出；泰文头部经原图放大和元素边界确认完整可点，无需修改视觉 CSS。
- 2026-08-27 20:56 Asia/Bangkok：PR #24 合并为 `72b1b586`，staging Worker `ffea982c-584e-4983-8d55-2b52d201d98b` 发布成功，production job 跳过。远端全套首轮 20 passed / 5 skipped / 1 failed；唯一失败是导出用例的 SSR 卡片已可见但客户端尚未接管，点击没有打开详情框。第三组 `codex/22-lanna-cutover` 从最新 main 建立，导出用例增加与三语流程相同的客户端挂载等待后复验。
- 2026-08-27 20:47 Asia/Bangkok：staging D1 完成 36/158/174 导入与全量结构校验；同一 SQL 重放时发现末尾审计 INSERT 使用随机 ID。改为按导入批次派生稳定审计 ID 并冲突忽略，新增逐字确定性 SQL 测试；修正 SQL 在本地与 staging 均连续重放两次成功，`npm run check` 全绿，并精确清理 1 条旧重复 staging 审计。staging R2 上传回读和独立 verify-only 均为 217/217、217,384,137 字节、清单 `d7889bf9…`。
- 2026-08-27 20:34 Asia/Bangkok：PR #24 第七次 required CI 全绿，浏览器为 13 passed / 3 skipped、无重试；前置依赖、追踪、46 tests、D1、SSR 与 dry-run 全部通过，开始 staging 数据与媒体迁移。
- 2026-08-27 20:31 Asia/Bangkok：PR #24 第六次 CI 的依赖审计、公共边界、T3 追踪、类型、46 tests、D1、SSR 和 dry-run 全部通过；浏览器为 12 passed / 3 skipped、1 failed。唯一失败是 390px 英文整页切换仍以默认 5 秒等待 URL；改为明确等待该路由 `DOMContentLoaded`，不等待媒体全量加载。
- 2026-08-27 20:25 Asia/Bangkok：三轮并发稳定性复跑最终为 9 passed / 3 skipped，无重试；`npm run check` 全部通过（46 tests、D1、SSR、staging dry-run）。390px 在共享负载下 SSR 已显示、但客户端挂载信号可能超过默认 5 秒；将明确的可交互挂载等待设为 15 秒，仍在后续语言菜单点击前强制确认客户端接管。
- 2026-08-27 20:24 Asia/Bangkok：重复浏览器测试确认泰文回顾页在 SSR `DOMContentLoaded` 与路由级样式注入之间存在约 250ms 的暂态原图宽度；最终布局没有溢出。无溢出断言改为轮询稳定布局，仍严格限制最终误差不超过 1px。
- 2026-08-27 20:21 Asia/Bangkok：PR #24 第五次 CI 在媒体密集项目页的 `page.goto` 等待全量 `load` 时超时，未进入 metadata 断言；其他 12 项浏览器测试通过。将项目导航统一改为等待 SSR `domcontentloaded`，语言链接以 URL 和客户端挂载信号确认，图片与导出继续由独立断言覆盖。
- 2026-08-27 20:17 Asia/Bangkok：PR #24 required CI 首次完整通过；CI 空库 PNG 成功完成 1080×1350 Canvas 下载。桌面三语流程出现一次自动重试，原因是英文整页导航后测试早于客户端挂载点击泰文菜单；增加 `html[data-language]` 挂载断言以消除时序波动，再运行最终 required CI。
- 2026-08-27 20:12 Asia/Bangkok：PR #24 第三次 CI 的依赖、追踪、Linux 类型、D1、构建和 dry-run 均通过；浏览器阶段发现 CI 空库 SVG fixture 无法完成 Canvas 下载，390px 三语流程在共享负载下达到 30 秒。改为脚本生成可被 Chromium 解码和重绘的标准 PNG，并增加确定性单元测试；三语流程使用 60 秒完整路径上限。
- 2026-08-27 20:06 Asia/Bangkok：PR #24 第二次 CI 已通过 T3 追踪门禁；Linux 类型检查发现 `archive/` 通用私有归档忽略规则使六个兰纳功能源文件未进入提交。将功能目录更名为不冲突的 `pattern-archive/`，本地 TypeScript 与 45 项单元测试通过，触发第三次 CI。
- 2026-08-27 20:04 Asia/Bangkok：[PR #24](https://github.com/CMI-Community/Website/pull/24) 已创建。首次 CI 在实现测试前被 PR 正文格式门禁拦截；补为标准 T3 模板并把失败原因写回工作台，以新提交触发使用最新 PR 上下文的 required CI。
- 2026-08-27 19:59 Asia/Bangkok：完成线上 `8714afac` 视觉与功能的原生模块化迁移、三语规范地址、Event metadata、只读 D1 白名单档案和 R2 迁移工具。真实浏览器首次暴露并修复语言/回顾跨路由点击无效；完整双视口 E2E 为 13 passed / 3 skipped。源端 6 个孤立对象与 22 条待权利复核记录继续明确阻止 production 切换。
- 2026-08-27 19:15 Asia/Bangkok：Vercel CLI 核得当前线上基线为 production 部署 `dpl_3ZTaLWQoe9xWdEAcwwnt3mQ1FFok` / 提交 `8714afac`，不再使用较早的 `65d4918`；从提交对象建立独立只读快照，旧脏工作区未改动。160 个 Supabase Storage 对象完成受控下载、ETag/MD5 和 SHA-256 核验；识别 6 个孤立源对象及 22 条待权利复核记录，作为 production 切换门禁保留。
- 2026-08-27 19:03 Asia/Bangkok：恢复并冻结兰纳 Supabase 源项目；核得 36 条公开档案（CMI-LN-0027 至 CMI-LN-0071）和 160 个媒体对象（150,120,950 字节）。撤销档案表写权限、将 `submit-pattern` 固定为 410 只读响应，Pattern Garden 独立函数保持不变；ADR 0007 接受。
- 2026-08-27 18:56 Asia/Bangkok：内容负责人接受 #20 并要求进入原生迁移；PR #21 合并、Issue #20 关闭，production 仍未发布。创建 [Milestone v0.3.0](https://github.com/CMI-Community/Website/milestone/3)、[#22](https://github.com/CMI-Community/Website/issues/22) 与 Proposed ADR 0007，开始项目路由、D1 模型和幂等迁移工具。
- 2026-08-27 15:32 Asia/Bangkok：创建 [#20](https://github.com/CMI-Community/Website/issues/20) 并开始 T1 实施；确认两处导航共用 `Projects` 单层分组菜单，首个系列为 WaytoAGI 切磋大会清迈场，production 仍保持未授权。
- 2026-08-27 15:50 Asia/Bangkok：完成类型化目录、共用菜单、目录单元测试与双视口 E2E；两次移动端目视检查分别暴露并修复首屏左越界和吸顶右越界，完整 E2E 固定为 3 workers 后稳定通过，进入 PR / staging review。
- 2026-08-27 15:53 Asia/Bangkok：[PR #21](https://github.com/CMI-Community/Website/pull/21) 首次 CI 被当日新增的 `nanoid < 3.3.18` 高危公告拦下；确认其为 Vite → PostCSS 间接依赖，只将锁文件从 3.3.17 补丁升级至 3.3.18，`npm audit --omit=dev` 恢复为 0 vulnerabilities。
- 2026-08-27 16:44 Asia/Bangkok：PR required CI 通过并从提交 `22db021` 部署 staging；远端完整套件首次因 Photo Museum 并发加载下的 5 秒滚动时序失败 1 项，截图显示吸顶导航随后已出现，单独复跑通过；改为先确认目标进入视口并使用 15 秒远端上限后，完整套件稳定为 17 passed / 3 skipped，双视口目视与控制台复核完成，等待内容负责人验收。
- 2026-08-11 12:24 Asia/Bangkok：确认旧 `CMI 海报工程/poster-wall` Worker 误覆盖 production，创建 Issue #16；从官网 `main` 与正确 production 配置恢复三屏首页，Worker 为 `6cb12718-4630-43b1-8988-7598e6043f8d`。
- 2026-08-11 12:24 Asia/Bangkok：开始 v0.2.1 修复，将共享小红书入口更新为用户提供的新短链，并增加固定目标测试。
- 2026-08-11 12:27 Asia/Bangkok：v0.2.1 `npm run check` 全部通过；本地 Playwright 桌面与 390px 为 7 passed、1 skipped，生产依赖审计为 0 个漏洞。
- 2026-08-11 12:35 Asia/Bangkok：PR #17 required CI 通过并合并；从 `main` 发布 v0.2.1 Worker `d5703143-aeb3-4676-9f07-6c42e860fe92`，production 桌面与 390px 为 15 passed、3 skipped，三屏官网和新小红书入口验收完成。
- 2026-08-08 15:11 Asia/Bangkok：创建 Milestone、Issue #11 和完整标签体系，开始建立三位一体可追溯协作地基。
- 2026-08-08 15:22 Asia/Bangkok：上下文骨架、记录模板和 CI 门禁完成首轮验证；第一次完整检查暴露并修正了检查器参数的 TypeScript 推断问题。
- 2026-08-08 15:30 Asia/Bangkok：PR #12 首次 required CI 通过，补齐 `v0.1.1` Release Record，三位一体协作地基进入 Shipped 状态。
- 2026-08-08：发布 `v0.1.0-foundation`，新平台接管生产域名，旧 Worker/D1 保留回滚。
- 2026-08-10 11:43 Asia/Bangkok：创建 Milestone v0.2.0、Issue #13 与 ADR 0005，开始三屏首页和 Photo Museum v1 实施。
- 2026-08-10 12:30 Asia/Bangkok：完成三屏首页、Photo Museum v1、全站社交入口与 Event Museum 嵌入；上传 staging R2、部署 staging 并完成桌面与 390px 自动化和目视验收，进入 review。
- 2026-08-10 12:30 Asia/Bangkok：创建 [PR #14](https://github.com/CMI-Community/Website/pull/14)，提交可审查实现、staging 证据、偏离记录与回滚合同；production 保持未部署。
- 2026-08-10 12:44 Asia/Bangkok：收到首轮 staging review；盘点新照片目录为 508 个文件，识别 7 个 v1 精确重复项，按 [ADR 0006](./adr/0006-photo-museum-v2-density-and-scale.md) 启动 528 张 Photo Museum v2 与首屏可读性调整。
- 2026-08-10 13:18 Asia/Bangkok：完成首屏放大紧字号和 Logo 五色模糊色场；528 张 Photo Museum v2 已以七轨高密度布局发布 staging，通过全部自动化与桌面/手机视口目视验收，进入第二轮 review。
- 2026-08-10 13:26 Asia/Bangkok：内容负责人完成手机验收并明确批准立即发布 production；创建 [v0.2.0 Release Record](./releases/v0.2.0.md)，开始版本化 R2 同步和 production 发布链。
- 2026-08-10 13:42 Asia/Bangkok：[PR #14](https://github.com/CMI-Community/Website/pull/14) 合并并关闭 Issue #13；production R2、Worker、裸域/`www`、桌面/390px 与 1056 个照片入口全部验收通过，发布 [v0.2.0](https://github.com/CMI-Community/Website/releases/tag/v0.2.0) 并进入 Shipped。

## Handoff Notes

- 新会话先读根级 `AGENTS.md`、本工作台、当前 Issue 和被链接的 ADR。
- 运行时资源名称和 GitHub 状态可能变化；执行发布、迁移或删除前必须现场验证。
- Issue 是任务状态权威源，工作台不复制 Issue 正文；若链接状态与本页文字冲突，先以 GitHub 状态为准并在当前 PR 修正本页。

## 私有手机采集箱

- [#50](https://github.com/CMI-Community/Website/issues/50) · [ADR 0022](./adr/0022-private-inbox.md) · VERIFIED 合成图片经 Swift 转码、分件提交、按用户隔离，未写入公开图库。预发布与正式私有桶均无公开域名。
