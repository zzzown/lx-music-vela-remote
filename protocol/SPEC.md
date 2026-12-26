# LX Music Band Interconnect 协议规范 (v1)

本协议用于 **小米手环 11 NFC (Xiaomi Vela `.rpk`)** 与 **魔改洛雪音乐 Android (`cn.toside.music.mobile.band`)** 之间通过 `system.interconnect` / `com.xiaomi.xms.wearable.MessageApi` 双向通信。

## 传输约束
- 编码：UTF-8 JSON 字符串
- 单包体积上限：**≤ 1800 字节**（UTF-8 byte length，预留蓝牙协议头与缓冲冗余）
- 字段长度上限：
  - 播放状态 `title` ≤ 40 字符，`singer` ≤ 28 字符，`listName` ≤ 18 字符
  - 歌单摘要 `name` ≤ 18 字符，单包最多 24 个歌单（超出保留前 24）
  - 曲目分页 `size` 默认 12，单页 `n`（歌名）≤ 20 字符、`s`（歌手）≤ 12 字符；若 UTF-8 总字节仍超过 1800，自动进一步截断或缩小本页条数保证硬上限
- 所有消息必带 `"v": 1` 与 `"t": "<type>"`。接收端对未知 `t` 应静默忽略，确保后续版本向前兼容。

## 1. 手环 → 手机
| `t` | 字段 | 说明 |
| --- | --- | --- |
| `hello` | `{"v":1,"t":"hello","app":"band11"}` | 握手并触发回推 `state` |
| `cmd` | `{"v":1,"t":"cmd","reqId":1,"act":"toggle"}` | `act`: `toggle` / `play` / `pause` / `next` / `prev` / `cycle_mode` / `vol_up` (5%) / `vol_down` (5%) / `vol_set` (`val: 0..100`) / `seek_delta` (`val`: 秒数偏移，如 `-5` / `5`) |
| `get_state` | `{"v":1,"t":"get_state","reqId":2}` | 拉取当前播放态与音量 |
| `get_lists` | `{"v":1,"t":"get_lists","reqId":3}` | 获取歌单摘要（默认试听 + 我的收藏 + 自建歌单） |
| `get_tracks` | `{"v":1,"t":"get_tracks","reqId":4,"listId":"default","page":0,"size":12}` | `listId: "__queue__"` 时查询当前播放队列；`page: -1` 表示自动定位到当前播放项所在页 |
| `play_track` | `{"v":1,"t":"play_track","reqId":5,"listId":"love","index":3}` | 在指定歌单/队列切歌播放（若 `listId == "__queue__"` 则使用当前播放列表） |

## 2. 手机 → 手环
| `t` | 字段 | 说明 |
| --- | --- | --- |
| `state` | `{"v":1,"t":"state","playing":true,"title":"...","singer":"...","cur":83,"dur":245,"mode":"listLoop","vol":60,"listId":"default","listName":"试听列表","idx":4,"total":58}` | 播放状态、切歌、模式、音量变化即时推送；进度播放中每 2s 节流推送 |
| `lists` | `{"v":1,"t":"lists","reqId":3,"items":[{"id":"default","name":"试听列表","n":58}]}` | 歌单摘要 |
| `tracks` | `{"v":1,"t":"tracks","reqId":4,"listId":"default","listName":"试听列表","page":0,"size":12,"total":58,"curIdx":4,"items":[{"i":0,"n":"歌名","s":"歌手"}]}` | 分页曲目列表 |
| `ack` | `{"v":1,"t":"ack","reqId":1,"ok":true,"err":""}` | 指令回执 |

## 3. 预留扩展位（v2，v1 暂缓）
- `cmd.act = "toggle_love"`：一键红心收藏当前歌曲到「我的收藏」
- `t = "lyric_line"`：实时逐行歌词同步（原词/译文）
- `t = "cover_chunk"`：封面缩略图分片传输
