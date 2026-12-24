# 公共导航与工具目录

主站、博客、系列和独立页面共用 [Navigation.tsx](../../app/modules/welcome/Navigation.tsx)、[样式](../../app/modules/welcome/navigation.css) 和 [菜单行为](../../app/modules/welcome/navigation-controller.ts)。主站直接渲染组件。独立站在构建时生成中英文页头，浏览器只加载当前域名的文件。

官网的 /tools 和旧域名共用 [工具数据](./projects.mjs) 与 [目录组件](../../app/modules/welcome/Directory.tsx)。[层级导航](../../app/modules/welcome/Trail.tsx)提供父级链接，直接打开也可以回到上级。站内页面使用同一标签，外部项目单独打开。弹窗的后退、关闭和焦点恢复需同时验证。

## 构建与验证

在仓库根目录运行 `npm run check:navigation`。生成目录 `output/navigation` 不进 Git。更新主导航后需同步发布下列两个独立 Worker。

- `cmi-community-tools` 使用 `directory/` 中的运行模块和图片。入口为 `worker.mjs`，`images/` 作为二进制模块。保留 `SHAODIAN` 和 `UKIYO_E` 两个已有服务绑定及域名。公开图录首页在目录网关加导航，三语切换、筛选、编辑入口仍由图录管理。捎点仅在公开首页加入主导航，原有大厅、发布和身份入口继续作为本地操作。打印、数据、后台及其他接口不改写。
- `cmi-community-program` 使用 `program.mjs` 作为 `navigation.mjs`，将 `cmi-nav/` 合入原静态目录。道场与工坊在文档头末尾插入 `head`，正文开头分别插入 `navigation["ai-dojo"][lang]` 和 `navigation["ai-3d"][lang]`。栏目自己的锚点放在下方，吸顶控件以 `var(--cm-header-height)` 定位。保留全部栏目静态资源和 `CMI` 绑定。

## 维护与回退

先核实每个 Worker 的活跃版本、模块、绑定和静态文件，再合入增量。独立站分别检查官网锚点、菜单、语言切换和原有功能。目录旧入口、捎点身份和请求透传继续保留。回退只切换受影响的服务，若已有新版本则单独撤销对应改动。无需修改域名、凭证、数据库或内容。
