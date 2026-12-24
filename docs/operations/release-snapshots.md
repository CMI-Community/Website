# 官网视觉归档

[发布工作流](../../.github/workflows/deploy.yml) 的 production 任务成功后，会自动调用[独立截图任务](../../.github/workflows/release-snapshots.yml)。单独运行 [Archive production visuals](https://github.com/CMI-Community/Website/actions/workflows/release-snapshots.yml) 只拍摄当前线上版本。请选择主分支，不要重跑整个发布任务。

## 每次发布后

1. 从生产任务进入归档任务，核对部署 ID、SHA、截图数量和缺项。官网的构建清单必须与线上相符。仅有文档合并、预发布构建或新标签时，不触发生产截图。
2. [拍摄清单](../../scripts/release-snapshots/cases.mjs) 覆盖中英文首页、菜单、展馆、文章、系列、活动、栏目和工具等公开画面。390 和 1280 像素用于跨版本比较，主要页面另拍 320 和 1440 等宽度。打开详情时按版式取样。超长的独立图录只拍首屏。画面采用 Chromium 模拟视口和减少动态效果设置，联系输入框遮挡。私密后台、登录流程、生产写操作及全业务状态测试另行处理。
3. 归档端下载名为 `cmi-ui-部署ID-运行SHA-工作流ID-尝试次数` 的加密制品。检查来源、运行记录、完整性和覆盖结果。标签晚于部署时用提交匹配，未命名的版本可按部署编号和 SHA 查找。发布记录分别写云端截图结果与本机接收情况。
4. 自动拍摄失败时检查任务摘要，已成功的画面和未完成项尽量同时加密留存。排除切版、网络或选择器变动后再单独补拍。若当时版本已被替换，保留历史缺口和当时的提交，不把新截图归给旧版。网站已经部署成功时，截图任务报错不代表网站已回滚。

## 怎样找回一版样式

从本机相册按页面和宽度对比历史包。先检查 `manifest.json` 中的运行 SHA，再在隔离目录解开 `source.zip`。首页主要在 `app/modules/welcome/`、`app/routes/home.tsx`、`public/welcome/` 和 `public/brand/`。将需要恢复的组件、样式和字体与现有代码对比，在新分支做最小改动，按正常流程验收。切换整站或恢复数据库需要单独决策。源码包不包含 D1、R2、第三方资源和独立站的运行数据。

## 加密、下载和校验

仓库只保存 [age 收件公钥](../../scripts/release-snapshots/recipient.txt)。[age](https://github.com/FiloSottile/age) 私钥保留在接收端，权限只允许持有人读取。运行器只上传密文，临时制品设置为 90 天。本机应在到期前同步并校验，旧包不自动清除。密钥需由持有人另行安全备份。轮换密钥时保留旧私钥，不提交私钥和解密后的归档。

必要时可从 GitHub Actions 下载临时制品，在私有空目录解开外层 ZIP 后执行以下命令。先核对制品来自本仓库可信的工作流和准确的运行 ID。

```sh
umask 077
age -d -i "$CMI_LOCAL_IDENTITY" -o package.zip snapshots.zip.age
unzip -t package.zip
```

校验明细包括清单及覆盖文件的 SHA-256、每张图片的尺寸和 SHA-256、源码包校验文件及提交身份。处理下载内容时不得执行其中的脚本。按 [ADR 0018](../adr/0018-release-snapshots.md) 维护权限和留存边界。
