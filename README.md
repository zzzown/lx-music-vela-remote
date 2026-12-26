# 洛雪控播 · lx-music-vela-remote

一套面向 **小米手环 11 NFC** 与 **Android 手机端洛雪音乐（魔改版）** 的跨端音乐遥控与增强项目。通过同包名、同证书签名（`cn.toside.music.mobile.band`），基于 Xiaomi Vela Interconnect / Wearable `MessageApi` 建立低开销双向通道，实现在手环上直接浏览歌单、切换播放队列与实时控播；同时对手机端进行了 Material 3 视觉与本地音乐导入能力增强。

## 核心组成

- **手环端快应用（`band-app/`）**
  - 应用名「洛雪控播」（`lx-music-band11`，当前 `v1.0.4` / `versionCode: 5`），基于 Xiaomi Vela 与 `aiot-toolkit` 构建，包含 4 个页面：
    - [player.ux](band-app/src/pages/player/player.ux)：播放/暂停、上下曲、±5s 进度微调、播放模式切换、音量调节、实时进度条与连接状态指示。
    - [lists.ux](band-app/src/pages/lists/lists.ux)：同步手机端歌单摘要（默认试听、我的收藏、自建歌单）并进入曲目列表。
    - [tracks.ux](band-app/src/pages/tracks/tracks.ux)：分页浏览歌单或当前播放队列（支持高亮当前曲目与点选切歌）。
    - [status.ux](band-app/src/pages/status/status.ux)：查看通道状态、就绪码、最近同步时间、错误信息，支持重新握手与震动反馈开关。

- **手机端魔改洛雪音乐（`lx-music-mobile/`）**
  - 基于 `lx-music-mobile` `v1.9.4`（React Native `0.73.11`），可与原版共存。
  - **手环互联桥接**：集成 Xiaomi Wearable SDK（`lx-music-mobile/android/wearable-sdk/`）与原生模块 [BandInterconnectModule.java](lx-music-mobile/android/app/src/main/java/cn/toside/music/mobile/band/BandInterconnectModule.java)，配合 `lx-music-mobile/src/core/band/`（`native.ts`、`protocol.ts`、`service.ts`、`state.ts`）管理连接、状态推送与指令响应。
  - **手环设置面板**：[Band/index.tsx](lx-music-mobile/src/screens/Home/Views/Setting/settings/Band/index.tsx) 提供互联开关、小米运动健康权限申请、重连、发送测试包及实时通信日志。
  - **Material 3 与本地音乐增强**：新增 M3 主题令牌与动态取色（[m3.ts](lx-music-mobile/src/theme/m3.ts)、[materialYou.ts](lx-music-mobile/src/utils/nativeModules/materialYou.ts)）以及本地音频扫描与导入（[localMediaScanner.ts](lx-music-mobile/src/utils/nativeModules/localMediaScanner.ts)、[localImport.ts](lx-music-mobile/src/core/localImport.ts)）。

- **通信协议（`protocol/`）**
  - [SPEC.md](protocol/SPEC.md) 定义 v1 双向 JSON 协议（UTF-8 单包硬上限 ≤ 1800 字节，字段自动截断与分页），覆盖 `hello` / `cmd` / `get_state` / `get_lists` / `get_tracks` / `play_track` 及 `state` / `lists` / `tracks` / `ack`。
  - 含协议单元测试 [protocol.test.mjs](protocol/protocol.test.mjs)。

- **构建与校验脚本（`scripts/`）**
  - [gen-signing-keys.ps1](scripts/gen-signing-keys.ps1)：生成/复用 RSA-2048 密钥库并导出 Vela 所需的 PEM 证书与私钥，保证 APK 与 RPK 同签。
  - [verify-artifacts.py](scripts/verify-artifacts.py)：校验证书指纹一致性、包名、RPK 脚本完整性与必备页面。
  - [aliyun-mirror.init.gradle](scripts/aliyun-mirror.init.gradle)：Android 构建镜像加速配置。

## 目录结构

```text
lx-music-vela-remote/
├── band-app/          # 小米手环 11 NFC Vela 快应用（洛雪控播）
├── lx-music-mobile/   # 魔改版洛雪音乐 Android 端（React Native）
├── protocol/          # 手环 ↔ 手机 Interconnect v1 协议规范与测试
├── scripts/           # 同证书签名生成、产物校验与构建辅助脚本
└── downloads/         # 参考用第三方 .rpk 包
```

## 后续扩展预留

协议 v1 已预留 v2 扩展位：`toggle_love`（一键红心收藏）、`lyric_line`（逐行歌词同步）与 `cover_chunk`（封面缩略图分片传输）。
