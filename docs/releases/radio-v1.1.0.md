# CMI Radio 正式导播接入

- 状态：Released
- 日期：2026-12-31
- Tag：`radio-v1.1.0`
- Commit：`85bcefc17515ab2b9a2a0ee61ecd5184816b999b`
- Runtime impact：production，独立电台
- [官网任务 #63](https://github.com/CMI-Community/Website/issues/63) · [电台 ADR](../adr/0027-community-radio.md) · [GitHub Release](https://github.com/CMI-Community/Website/releases/tag/radio-v1.1.0)

## Changes

iPhone 和 Mac 导播端 0.2.0（3）接入 [CMI 正式电台](https://cmi.community/radio)。新场次在开播前标明听众域名。普通听众能查到节目后，导播端亮起 LIVE ONLINE。[首页](https://cmi.community/)和频道页继续使用同源收听接口。旧录音的来源仍指向原来的录音库。

## Data and Migration

电台 Worker 增加 SQLite Durable Objects 迁移 `v2-native-studio`。原有公开频道、彩排和电脑推流协议继续使用既有频道标识。本机保留 WAV，已授权的云端录音、转写与编辑记录只供配对设备访问。离线补传独立于公开播出。

## Configuration

正式电台 Worker `cmi-radio` 使用 `cmi.community/radio*`，版本 `a7e37c6d-3466-4494-a396-4d76e8f8e742`。现有 CHANNEL、STUDIO_KEY 与新建的 LIBRARY、TAPES、AI 一起生效。主站继续使用 v0.18.0。预发布节目与设备授权留在预发布环境。

## Verification

- VERIFIED 原生录音和推流代码以 48 kHz 合成语音发送完整场次。正式频道收到了本场节目标识，匿名桌面 Chromium 和移动尺寸 WebKit 在首页、频道页均显示节目并实际播放。收播后，公开状态回到待机。
- VERIFIED 测试录音可从私有录音库取回，共 44.011 秒。英文识别生成了 15 条带时间的片段。现场标记、编辑后重新读取和 M4A 下载均通过。
- VERIFIED 本地运行时覆盖旧推流端频道占用、彩排隔离、公开授权、私下补传和未配对下载。桌面首页首次自动点击在 6 秒限时内未完成，随后用真实鼠标坐标点击复测，播放器持续收到 AAC 并开始播放。
- 公开素材采用合成播报。线上验证只使用正常听众请求。[电台回归用例](../../tools/radio/native.test.mjs)

## Known Issues

本次线路验证使用合成输入。实体活动、移动网络和用户自己的麦克风单独验收。过往预发布录音保留在原站点。

## Rollback

发现问题时先由导播收播。要暂停新增的导播接口，可保留该版本的三个 Durable Object 类和绑定，在 Worker 中停用 `/radio/studio/api/`，并回读旧推流、公开状态和收听页。这样可保留正式私有录音。上一版公开频道实现见 `0bc82c1d-6623-4847-861e-85adb85f75b5`。

