# CMI 照片管理接口 v1

适用于照片浏览器、桌面编辑器和上传服务。覆盖后台「照片管理」登记的全部照片，包含历史照片、草稿、已发布及已下架内容。不会读取管理员账号、文章内嵌素材、独立活动海报或整个对象存储。下载的是图库保存的主图或缩略图。拍摄原件保留在上传端。

[OpenAPI 3.0 接口定义](./photos-v1.openapi.yaml) 可导入支持 OpenAPI 的开发工具。将服务器地址设为自己的站点，认证方式选择 HTTP Bearer，在本地配置密钥。

## 先选权限

管理员在「API 授权」选择「照片管理」，为每个工具设置独立来源名和有效期。签发前 10 分钟内需完成验证码登录，默认有效期 7 天，最长 90 天。密钥仅在签发时显示一次，可单独撤销。已有活动密钥不获得图库权限。

| 工具 | 建议勾选 |
| --- | --- |
| 浏览器 | 读取整个照片库 `photos:read` |
| 单向草稿上传器 | 上传与写入 `photos:write` |
| 直接新建并发布 | 写入和发布 `photos:write`、`photos:publish` |
| 编辑器 | 读取和写入，修改公开图片需另加 `photos:publish`，撤回公开图片需 `photos:unpublish` |

所有请求都带 `Authorization: Bearer <密钥>`，图片地址也一样。来源名必须和签发时一致。仅将密钥配置在可信桌面应用或自己的服务端。第三方网页应通过自己的受控服务端转发，不把密钥编进网页、图片 URL 或日志。

## 直接使用上传器

在项目根目录使用 Node.js 24 安装锁定依赖。用进程环境传入 `CMI_ORIGIN`、`CMI_SOURCE`、`CMI_PHOTO_TOKEN`。地址使用部署过本功能的站点根地址。以下本机示例需要本地开发站与本地签发的密钥。

```sh
npm ci
export CMI_ORIGIN=http://127.0.0.1:5173
export CMI_SOURCE=photo-editor
# CMI_PHOTO_TOKEN 由密钥管理器注入
node scripts/photo-client.mjs list
node scripts/photo-client.mjs save manifest.json
```

`list` 自动翻页，逐行输出 JSON。`save` 接受 1 至 50 项，各自独立。路径相对当前工作目录。示例中的第一项会保存为草稿，第二项仅在明确选择发布时使用。

```json
[
  {"key":"garden-001","file":"garden.jpg","metadata":{"alt":"草坪上的圆桌","sortOrder":10}},
  {"key":"kitchen-002","file":"kitchen.png","metadata":{"alt":"厨房开饭了","status":"published","sortOrder":20}}
]
```

只更新资料时使用 `{"id":"从详情取得的ID","version":1,"metadata":{"alt":"新的说明"}}`。加上 `file`、全新 `key` 可同时替换图片。结果带从 0 开始的 `index`，有失败时进程返回非零退出码。仅重试失败项。网络中断、结果不明时，用完全相同的请求和原 key 重试。不要为同一次上传更换 key。

## 桌面编辑器调用

[Node 客户端](../scripts/photo-client.mjs) 可直接导入。浏览时按需获取缩略图。提交编辑时带上开始编辑时读到的版本，避免覆盖别人后续的修改。

```js
import { photoClient } from "./scripts/photo-client.mjs";
const api = photoClient({
  origin: process.env.CMI_ORIGIN,
  source: process.env.CMI_SOURCE,
  token: process.env.CMI_PHOTO_TOKEN
});
for await (const item of api.list()) {
  const preview = await api.image(item.id, true); // Blob
  console.log(item.alt, preview.size);
  break;
}
const { photo } = await api.get(photoId);
const full = await api.image(photo.id);
// 本地编辑并另存后，提交替换图
await api.save({
  id: photo.id, version: photo.version, file: editedFile,
  key: stableUploadId, metadata: { alt: revisedCaption }
});
```

## HTTP 合同

基础路径为 `/api/v1/integrations/{source}/photos`。URL 中的 `{source}` 使用 2 至 64 位小写字母、数字或连字符，首位不能为连字符。每次写入一张，批次由客户端管理。后台最多 50 个编辑窗口，最多同时传输 3 张，命令行工具同时处理 2 张。

| 方法 | 相对路径 | 请求与返回 |
| --- | --- | --- |
| GET | `?limit=50&after=...` | 返回 `{photos, nextCursor}`。按 ID 升序，每页 1 至 100 张。将游标 URL 编码后传入下一页的 after，直到 nextCursor 为 null。更新期间不是冻结快照 |
| GET | `/{id}` | 返回 `{photo}` 与强 ETag，如 `"v3"` |
| GET / HEAD | `/{id}/image` | 读取主图或响应头 |
| GET / HEAD | `/{id}/preview` | 读取缩略图。无缩略图的旧照片暂用主图 |
| POST | 基础路径 | multipart 新建，成功返回 201 和 `{photo}` |
| PATCH | `/{id}` | 传 `If-Match: "v3"` 和 JSON 部分字段，或 multipart 同时换图。成功返回 200 与新版本 |

照片字段为 `id`、`alt`、`width`、`height`、`status`、`eventId`、`seriesId`、`sortOrder`、`version`、`createdAt`、`updatedAt`、`url`、`thumbnailUrl`。两个地址是相对站点根目录的受保护地址。图片、后台信息和已下架内容均禁止缓存。公开页面独立判断发布状态，关联未发布活动的照片即使状态为 published 也不会显示。

可写字段如下。

| 字段 | 规则 |
| --- | --- |
| alt | 新建必填，去掉两端空格后 1 至 300 个字符 |
| status | draft（默认）、published 或 unpublished |
| eventId、seriesId | 已存在的关联 ID 或 null。接口下由调用方显式指定 |
| sortOrder | 0 至 1,000,000 的整数，默认 0，数值较小的先显示 |

### 文件传输

管理页面与配套上传器接受单张不超过 30 MiB（31,457,280 字节）的 JPG、PNG、WebP 静态图片。两者都在本地校正方向、生成缩略图和压缩主图，减少原图上传和定位信息外泄。优先高质量编码，仍超限才按比例缩小。复杂纹理和超大图可能降低分辨率，无法保证数学无损。请保管原图。

直接对接 HTTP 的应用需实现相同的预处理，或调用 `prepareFiles(path,metadata)`。服务端接收处理后的两个文件，检查字节数、文件头、声明类型、像素尺寸和宽高比。直接传输的客户端应自行清除 EXIF，确保两个文件来自同一张照片。不要把 30 MB 原件直接发到 multipart 端点。

- `file` 为主图，最多 1,000,000 字节，长边最多 16,000 像素，总计最多 4,000 万像素。
- `thumbnail` 为缩略图，最多 200,000 字节，长边最多 480 像素。
- `metadata` 为 JSON 文本。各字段只出现一次，主图和缩略图均接受 JPEG、PNG、WebP。
- 上传时必填 `Idempotency-Key`，8 至 128 位英数字、下划线或连字符。相同密钥下保留 7 天，重试返回该次提交结果。重新编辑时用新值。纯 JSON 修改只需 If-Match。

```sh
base="$CMI_ORIGIN/api/v1/integrations/$CMI_SOURCE/photos"
curl --fail-with-body "$base" \
  -H "Authorization: Bearer $CMI_PHOTO_TOKEN" \
  -H "Idempotency-Key: garden-001" \
  -F 'file=@garden.webp;type=image/webp' \
  -F 'thumbnail=@garden-small.webp;type=image/webp' \
  -F 'metadata={"alt":"草坪上的圆桌","status":"draft"}'
curl --fail-with-body -X PATCH "$base/$PHOTO_ID" \
  -H "Authorization: Bearer $CMI_PHOTO_TOKEN" \
  -H 'Content-Type: application/json' -H 'If-Match: "v1"' \
  --data '{"status":"published"}'
```

错误返回 `{error:{code,message}}`。401 检查密钥是否有效，403 检查来源与授权，404 检查照片 ID，409 检查版本或上传标识，413 重新压缩，415 检查请求格式，422 修正图片或资料，428 补上 If-Match。遇到版本冲突时重新获取详情并确认差异。接口不提供永久删除。
