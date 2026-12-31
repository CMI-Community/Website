# Architecture Decision Records

ADR 保存跨任务仍然有效、影响长期边界或难以回滚的决定。普通实现选择留在 Issue/PR，可撤销实验使用 [Experiments](../experiments/README.md)。

## Registry

| ADR | Status | Decision |
| --- | --- | --- |
| [0001](./0001-platform-foundation.md) | Accepted | 官网采用 React Router 全栈和 Cloudflare 平台地基 |
| [0002](./0002-open-source-and-brand-boundary.md) | Accepted | Apache-2.0 代码许可与 CMI 品牌内容分离 |
| [0003](./0003-identity-and-publishing.md) | Accepted | 邀请制身份、服务端角色和 D1 单一发布源 |
| [0004](./0004-traceability-governance.md) | Accepted | 任务、思考、过程三位一体可追溯协作 |
| [0005](./0005-homepage-museums-and-public-photo-catalog.md) | Accepted | 根路径承载三屏首页，照片使用版本化 R2 公共目录 |
| [0006](./0006-photo-museum-v2-density-and-scale.md) | Accepted | Photo Museum v2 使用 528 张规模化目录与七条高密度轨道 |
| [0007](./0007-project-native-routing-and-lanna-migration.md) | Accepted | Projects 原生路由与兰纳档案迁移 |
| [0008](./0008-upcoming-activity-lifecycle.md) | Superseded | 近期活动目录与 Event Museum 自动流转 |
| [0009](./0009-recent-activity-timeline.md) | Accepted | 近期活动使用双侧连续时间线 |

新增 ADR 时复制 [template.md](./template.md)，使用下一个四位编号。状态只能是 Proposed、Accepted、Rejected 或 Superseded；已接受 ADR 不直接重写结论。

- [ADR 0010：D1 活动后台与限定范围的机器授权](./0010-managed-events-and-scoped-integrations.md) — Accepted，2026-11-01，本地实施；线上未发布。

- [ADR 0011：可选海报与正文自动填表](./0011-optional-event-autofill.md)

- [ADR 0012：社区系列、照片与历史活动管理](./0012-community-series-and-photo-management.md) — Proposed，本地实施候选。

- [ADR 0013：活动海报按时间浏览与独立滚动方式](./0013-event-museum-time-order-and-motion.md) — Accepted，2026-11-18；仅替代 ADR 0009 的 Museum 入馆时间限制。

- [ADR 0014](./0014-poster-spectrum-and-local-glob-safeguard.md)：随机／像素色谱排序与本地 glob 安全修补（Accepted）。

- [ADR 0015](./0015-blog-publishing.md)：官网博客、署名与公开译文（Accepted）。

- [ADR 0016](./0016-blog-images-and-permalinks.md)：博客封面、头图与永久短链接（Proposed）。

- [ADR 0017](./0017-photo-uploads-and-integrations.md) 照片批量处理与图库授权（Proposed）。

- [ADR 0018](./0018-release-snapshots.md) 正式版本的加密视觉档案（Proposed）。

- [ADR 0019](./0019-public-version-history.md) 官网版本记录与公开预览（Accepted）。

- [ADR 0020](./0020-home-museum-loading.md) 首页分区加载照片与海报（Accepted）。

- [ADR 0021](./0021-glass-community.md) 玻璃创作、共享素材与匿名投票（Accepted）。

- [ADR 0022](./0022-private-inbox.md) 手机剪藏与私有采集箱（Proposed）。

- [ADR 0023](./0023-local-glass-camera.md) 玻璃相机的本机取景与拍照（Proposed）。
- [ADR 0024](./0024-studio-library.md) 私有文稿、采集整理和多重关联（Proposed）。

- [ADR 0025](./0025-public-counts.md) 公开页面的联系意向统计（Accepted）。

- [ADR 0026](./0026-community-places.md) 社区地点、全站搜索和匿名互动（Accepted）。

- [ADR 0027](./0027-community-radio.md) 社区电台与本机导播（Accepted）。

- [ADR 0028](./0028-new-year-live.md) 跨年现场投稿与大屏（Accepted）。
