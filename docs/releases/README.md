# Release Records

Release Record 是 production 发布和治理版本的仓库内持久证据。GitHub Release 必须链接对应文件；GitHub Actions 原始日志可能过期，因此关键结论要写回记录。

正式部署后核对[加密视觉档案](../operations/release-snapshots.md)。归档流程的调整单独记录，保留原有发布标签。

## Registry

| Release | Runtime impact | Record |
| --- | --- | --- |
| `v0.1.0-foundation` | 新 Worker 接管 production | [Foundation release](./v0.1.0-foundation.md) |
| `v0.1.1` | 文档与治理，不触发 production 发布 | [Context foundation](./v0.1.1.md) |
| `v0.2.0` | 三屏正式首页与 528 张 Photo Museum | [Homepage Museums](./v0.2.0.md) |
| `v0.2.1` | 恢复三屏官网并更新小红书入口 | [Homepage restore and Xiaohongshu](./v0.2.1.md) |
| `v0.3.0` | Projects 原生兰纳站、两级项目菜单与近期活动生命周期 | [Projects and Upcoming Activities](./v0.3.0.md) |
| `v0.3.1` | 近期活动双侧时间线、三态流转与完成后 24 小时保障 | [Recent Activity Timeline](./v0.3.1.md) |
| `v0.3.2` | 9 月 6 日分享会与两场独立 AI+3D 校园工坊 | [September Activities](./v0.3.2.md) |
| `v0.3.3` | 食天然、冰皮月饼与 CMI TALK #14 三场社区活动 | [September Community Activities](./v0.3.3.md) |
| `v0.3.4` | 纠正 CMI TALK #13，新增《明月照他乡》大人/儿童双路线活动 | [CMI TALK #13 and Cultural Night](./v0.3.4.md) |
| `v0.3.5` | 活动合作须知独立页、首页入口与兼容安全更新 | [活动合作须知](./v0.3.5.md) |
| `v0.3.6` | 首页顶部及滚动固定导航增加合作须知入口 | [顶部合作入口](./v0.3.6.md) |
| `v0.4.0` | 活动后台及 D1/R2 正式发布 | [活动后台](./v0.4.0.md) |
| `v0.4.1` | 工具目录与捎点路径恢复、官网工具导航 | [工具入口](./v0.4.1.md) |
| `v0.5.0` | 图片浏览修复、照片及活动管理、系列栏目与增量迁移 | [社区内容管理](./v0.5.0.md) |
| `v0.6.0` | 海报时间／随机／色谱排序、同步／差速滚动与依赖修补 | [海报排序与同步滚动](./v0.6.0.md) |
| `v0.7.0` | 官网 Blog、作者、内容关联与中英全文翻译 | [官网 Blog](./v0.7.0.md) |
| `v0.8.0` | 后台照片批量编辑、缩略图与独立授权图库接口 | [照片管理与图库 API](./v0.8.0.md) |
| `v0.9.0` | 市集双语首页、七个栏目、同页活动及展馆 | [市集首页](./v0.9.0.md) |
| `v0.9.1` | 工坊及作品图录直达入口，兼容原书签 | [工坊与浮世绘](./v0.9.1.md) |
| `v0.9.2` | 八个首屏联系入口、LINE 群、栏目和展馆导航 | [首页联系与导航](./v0.9.2.md) |
| `v0.9.3` | 微信加群、双语联系和活动合作咨询 | [加群和联系](./v0.9.3.md) |
| `v0.9.4` | 官网、博客、系列与独立站共享导航，首页突出 CMI | [统一主导航与首页字标](./v0.9.4.md) |
| `v0.9.5` | 官网新增工具目录，博客、栏目与工具共用层级导航和弹窗返回 | [博客、工具和站内返回](./v0.9.5.md) |
| `v0.9.6-glass` | 正面透明玻璃、可暂停的光纹与统一斜体标题 | [玻璃首页](./v0.9.6-glass.md) |
| `v0.9.6` | 官网弹窗关闭后保留页面与阅读位置 | [修复弹窗回退](./v0.9.6.md) |
| `v0.10.0` | 官网版本记录、公开子页截图与部署后自动更新 | [官网版本记录](./v0.10.0.md) |
| `v0.10.1` | 泰国特色与 CMI 社区推荐，手机首屏进入 Google 地图 | [清迈吃喝玩乐地图](./v0.10.1.md) |
| `v0.11.0` | 主页和主导航进入 133 个地点的双语列表，支持搜索和导航 | [CMI 社区地图](./v0.11.0.md) |
| `v0.11.1` | 手机活动卡、玻璃首帧和展馆加载，新增公开照片目录 | [手机首页滚动与分批加载](./v0.11.1.md) |
| `v0.12.0` | 读诗、装扮、画笔与作品墙，手机和平板倾斜感光 | [玻璃里的诗与画](./v0.12.0.md) |
| `v0.12.1` | 玻璃定位与移动端 cosplay 入口 | [玻璃回到原位](./v0.12.1.md) |

production 发布前复制 [template.md](./template.md)。回滚时更新原记录并关联新的 Bug/Incident Issue，不删除失败发布历史。

## Local candidates（未发布）

| 日期 | 范围 | 本地验收记录 |
| --- | --- | --- |
| 2026-11-01 | 活动后台第一版，仅本地分支与提交 | [Events admin local](./2026-11-01-events-admin-local.md) |
| 2026-11-15 | 图片浏览修复、照片与活动管理、系列栏目，仅本地候选 | [Community content local](./2026-11-15-community-content-local.md) |
| 2026-11-18 | 活动时间排序与同步／差速滚动，本地候选 | [Event wall local](./2026-11-18-event-wall-local.md) |
| 2026-11-18 | 四种排序、同步滚动及依赖修补候选 | [Spectrum candidate](./2026-11-18-event-wall-spectrum-candidate.md) |
