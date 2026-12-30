# ADR 0026 社区地点、搜索与访客互动

- 状态：Accepted
- 日期：2026-12-29
- 关联 Issue：[首页与地图 #63](https://github.com/CMI-Community/Website/issues/63)

## 决策

由 D1 的 `community_places.id` 标识地点。原清单 133 个编号沿用，新增记录递增。店铺改名、地图服务改变、排名变化或没有商家 ID，均保持原有分享地址 `/map/:id` 和 Studio 的引用。地点公开展示，新增和编辑沿用活动管理员验证。同一版本的正文和关联批量写入，版本冲突返回 409。日后饭局直接引用地点主键。

`place_links` 分别用外键关联已有活动、栏目和照片。只展示各来源允许公开的内容，反向链接在活动和栏目页展示。首次迁移仅关联场地明确写有 CMI Studio 的已发布活动和注明这一场地的《牛来》观影。后续通过后台选择。原来的活动地点文字保留，名称相似不能自动合并。

分类用于大类入口，共用中英文标签可点选，简介描述具体地点。检索词覆盖别名、业务和购物需求，不作为库存或营业保证。地图与全站复用分词和排序，名称、标签、检索词、简介和推荐依次加权。全站还查公开活动、栏目、照片说明和文章标题、摘要。为让这批地点即时筛选，浏览器收到检索词，但界面不罗列。不要在这些字段填私密资料。推荐理由和初遇时间由编辑填写，空值不展示，原清单短备注独立保留。

访客无需注册。同一规范化网络地址对每处地点计一票，以服务端 HMAC 和复合主键去重。业务表不存原始地址，共用网络可能合计一票，换网络可能再次计票。留言允许匿名、只存纯文字，姓名至多 32 字符，正文至多 800 字符。限制同源请求、正文大小、频次，管理员可隐藏和恢复，列表计数和公开分页同步过滤。地点个人状态使用私有无缓存响应。

地点管理支持读入本机手记导出的 JSON。格式为 `cmi-place-notes/1`，`rows` 中使用 `id` 和 `title` 双重核对。只将本条非空的 `met`、`recommendation`、`recommendationEn` 填入表单，文件本身留在浏览器。管理员预览、选择填入和点击保存是三个分开的步骤。

## 数据来源与可选服务

- [初始数据](../../migrations/0015_places_catalogue.sql)保留原清单的 Google 导航入口和已有外链图片。三处原坐标和 85 处匹配到的 [Overture Places](https://docs.overturemaps.org/guides/places/) 参考位置可供开放底图使用。其余 45 处仅列出原导航，待核对。匹配点保留 Overture ID，详见[署名与许可](../../public/map-data-notice.txt)。开源底图按[瓦片使用规则](https://operations.osmfoundation.org/policies/tiles/)仅加载当前视图。
- `MAPS_BROWSER_KEY` 是公开的浏览器密钥，按环境限制域名、API 与配额。可配置 `MAPS_MAP_ID`。Google Maps JavaScript、Geocoding 和 Places UI Kit 按需启用。仅在访客主动切换后加载 Google 地图，缺少的点按 Place ID 查询，结果仅用于当前 Google 视图。详情页按需加载[官方商家详情组件](https://developers.google.com/maps/documentation/javascript/places-ui-kit/place-details)。遵守[资料使用政策](https://developers.google.com/maps/documentation/places/web-service/policies)，不抓取或索引评论，不向模型转发地图服务返回的内容。
- `PLACE_AI_KEY` 仅限服务端。管理员主动生成时，只传名称、分类和可授权使用的业务事实。每日共 180 次上限。模型建议经结构和长度校验，编辑可预览、调整再保存。模型未启用时，现有简介、检索、人工编辑和访客互动仍可用。
- 建议在接收真实互动前固定独立的 `PLACE_VOTE_SECRET`。未设置时采用按用途分隔的 `BETTER_AUTH_SECRET`，更换密钥会让已投票网络重新获得投票资格。无需将地址写入业务日志。

## 验证、发布与回退

先备份目标 D1，在预发布顺序应用[建表](../../migrations/0014_community_places.sql)、[地点](../../migrations/0015_places_catalogue.sql)和[活动关联](../../migrations/0016_place_event_links.sql)，核对旧 ID、导航、外键和重复导入风险。迁移由 Wrangler 记账，不手动重复执行。同步发布 Worker 的限流绑定。检查公开页、未登录写入、后台权限、缩略图、署名与真实分享预览。验证 Google 域名限制、配额及 AI 实调前保持相关配置为空。按环境取得发布授权后再上线。

应用回退至此前的 Worker 即可恢复旧版静态地图。保留新增表、留言、票数和编辑内容。恢复新版本时继续使用原去重密钥。若仅第三方服务异常，停用对应配置即可。
