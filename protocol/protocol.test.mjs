import test from 'node:test'
import assert from 'node:assert/strict'

import {
  PROTOCOL_VERSION,
  MAX_PAYLOAD_BYTES,
  QUEUE_LIST_ID,
  utf8ByteLength,
  truncateText,
  nextPlayMode,
  resolvePage,
  resolveBandProgress,
  parseIncomingMessage,
  buildStateMessage,
  buildListsMessage,
  buildTracksMessage,
  buildAckMessage,
} from '../lx-music-mobile/src/core/band/protocol.ts'

import {
  formatTime,
  formatModeLabel,
  parseIncoming,
  resolveIncomingProgress,
  buildHello,
  buildCmd,
  buildGetTracks,
  buildPlayTrack,
} from '../band-app/src/common/protocol.js'

test('utf8ByteLength matches Buffer.byteLength for ASCII, CJK, and emoji', () => {
  for (const s of ['', 'hello', '洛雪音乐控播测试', '🎵周杰伦 - 七里香 (Live)']) {
    assert.equal(utf8ByteLength(s), Buffer.byteLength(s, 'utf8'))
  }
})

test('truncateText enforces max length with ellipsis', () => {
  const longTitle = '这是一首非常非常非常非常非常非常非常非常非常非常非常非常非常长的歌名测试'
  const out = truncateText(longTitle, 20)
  assert.equal(out.length, 20)
  assert.ok(out.endsWith('…'))
  assert.equal(truncateText('短歌', 20), '短歌')
  assert.equal(truncateText(null, 20), '')
})

test('nextPlayMode cycles listLoop -> singleLoop -> random -> listLoop', () => {
  assert.equal(nextPlayMode('listLoop'), 'singleLoop')
  assert.equal(nextPlayMode('singleLoop'), 'random')
  assert.equal(nextPlayMode('random'), 'listLoop')
  assert.equal(nextPlayMode('list'), 'listLoop')
  assert.equal(nextPlayMode('none'), 'listLoop')
})

test('resolvePage handles queue auto-centering and clamping', () => {
  assert.equal(resolvePage(-1, 58, 12, 25), 2)
  assert.equal(resolvePage(-1, 58, 12, -1), 0)
  assert.equal(resolvePage(99, 58, 12, 0), 4)
  assert.equal(resolvePage(-1, 0, 12, -1), 0)
})

test('buildTracksMessage stays within MAX_PAYLOAD_BYTES even for dense CJK tracks', () => {
  const tracks = Array.from({ length: 40 }, (_, i) => ({
    name: `超长中文歌曲标题测试编号第${i + 1}首含副标题与现场版信息`,
    singer: `非常长的合唱歌手组合名称甲乙丙丁${i + 1}`,
  }))
  const msg = buildTracksMessage({
    reqId: 42,
    listId: QUEUE_LIST_ID,
    listName: '这是一个很长很长的当前播放歌单名字',
    tracks,
    requestedPage: -1,
    size: 12,
    curIdx: 15,
  })
  const json = JSON.stringify(msg)
  assert.equal(msg.v, PROTOCOL_VERSION)
  assert.equal(msg.t, 'tracks')
  assert.equal(msg.page, 1)
  assert.equal(msg.curIdx, 15)
  assert.ok(msg.items.length >= 1)
  assert.ok(Buffer.byteLength(json, 'utf8') <= MAX_PAYLOAD_BYTES, `bytes=${Buffer.byteLength(json, 'utf8')}`)
})

test('buildStateMessage, buildListsMessage, and buildAckMessage produce bounded valid JSON', () => {
  const state = buildStateMessage({
    playing: true,
    title: '七里香'.repeat(20),
    singer: '周杰伦'.repeat(20),
    cur: 83.6,
    dur: 299.2,
    mode: 'listLoop',
    vol: 120,
    listId: 'default',
    listName: '试听列表'.repeat(10),
    idx: 4,
    total: 58,
    ts: 1234567890,
  })
  assert.equal(state.cur, 84)
  assert.equal(state.vol, 100)
  assert.ok(Buffer.byteLength(JSON.stringify(state), 'utf8') <= MAX_PAYLOAD_BYTES)

  const lists = buildListsMessage(
    7,
    Array.from({ length: 30 }, (_, i) => ({ id: `userlist_${i}`, name: `我的超长歌单名称第${i}个`, n: i * 10 }))
  )
  assert.ok(lists.items.length <= 24)
  assert.ok(Buffer.byteLength(JSON.stringify(lists), 'utf8') <= MAX_PAYLOAD_BYTES)

  const ack = buildAckMessage(9, false, '错误：'.repeat(40))
  assert.equal(ack.ok, false)
  assert.ok(ack.err.length <= 60)
})

test('band and phone protocol parsers handle strings, objects, invalid JSON, and future frames', () => {
  assert.equal(parseIncomingMessage('not-json'), null)
  assert.equal(parseIncomingMessage(null), null)
  assert.deepEqual(parseIncomingMessage(JSON.stringify(buildHello())), { v: 1, t: 'hello', app: 'band11' })
  assert.deepEqual(parseIncomingMessage(buildCmd(3, 'vol_set', 65)), { v: 1, t: 'cmd', reqId: 3, act: 'vol_set', val: 65 })
  assert.deepEqual(parseIncomingMessage(buildCmd(10, 'seek_delta', -5)), { v: 1, t: 'cmd', reqId: 10, act: 'seek_delta', val: -5 })
  assert.deepEqual(parseIncomingMessage(buildCmd(11, 'seek_delta', 5)), { v: 1, t: 'cmd', reqId: 11, act: 'seek_delta', val: 5 })
  assert.deepEqual(parseIncoming(JSON.stringify(buildGetTracks(4, 'love', -1, 12))), {
    v: 1,
    t: 'get_tracks',
    reqId: 4,
    listId: 'love',
    page: -1,
    size: 12,
  })
  assert.deepEqual(parseIncoming(buildPlayTrack(5, 'love', 2)), { v: 1, t: 'play_track', reqId: 5, listId: 'love', index: 2 })

  // Double-encoded JSON and wrapped { data / message } payloads
  const cmd = buildCmd(8, 'toggle')
  assert.deepEqual(parseIncomingMessage(JSON.stringify(JSON.stringify(cmd))), cmd)
  assert.deepEqual(parseIncomingMessage({ data: cmd }), cmd)
  assert.deepEqual(parseIncomingMessage({ data: JSON.stringify(cmd) }), cmd)
  assert.deepEqual(parseIncomingMessage({ message: JSON.stringify(cmd) }), cmd)
  assert.deepEqual(parseIncoming(JSON.stringify(JSON.stringify(cmd))), cmd)
  assert.deepEqual(parseIncoming({ data: cmd }), cmd)

  // Future v2 frame must parse cleanly (and be ignored by v1 handler without throwing)
  assert.deepEqual(parseIncomingMessage('{"v":2,"t":"lyric_line","text":"你好"}'), { v: 2, t: 'lyric_line', text: '你好' })
  assert.equal(formatTime(83), '01:23')
  assert.equal(formatModeLabel('singleLoop'), '单曲')
  assert.equal(formatModeLabel('random'), '随机')
  assert.equal(formatModeLabel('listLoop'), '循环')
})

test('resolveBandProgress prefers live TrackPlayer position when screen-off cache is stale or zero', () => {
  // Screen-off track change: cachedCur stuck at 0 while ExoPlayer is at 92.4s
  assert.deepEqual(
    resolveBandProgress({ livePos: 92.4, liveDur: 245, cachedCur: 0, cachedDur: 245 }),
    { cur: 92.4, dur: 245 }
  )
  // Mid-song screen-off: cachedCur frozen at 30s while ExoPlayer advanced to 118s
  assert.deepEqual(
    resolveBandProgress({ livePos: 118, liveDur: 245, cachedCur: 30, cachedDur: 245 }),
    { cur: 118, dur: 245 }
  )
  // Explicit seek to 0 or fresh track start (cachedCur already 0)
  assert.deepEqual(
    resolveBandProgress({ livePos: 0, liveDur: 245, cachedCur: 0, cachedDur: 245 }),
    { cur: 0, dur: 245 }
  )
  // Transient livePos=0 mid-track falls back to cachedCur
  assert.deepEqual(
    resolveBandProgress({ livePos: 0, liveDur: 245, cachedCur: 65, cachedDur: 245 }),
    { cur: 65, dur: 245 }
  )
  // Single-loop natural restart near track end allows 0
  assert.deepEqual(
    resolveBandProgress({ livePos: 0, liveDur: 245, cachedCur: 244, cachedDur: 245 }),
    { cur: 0, dur: 245 }
  )
})

test('resolveIncomingProgress guards against stale cur=0 on same track while allowing track switches and restarts', () => {
  const basePrev = {
    title: '七里香',
    singer: '周杰伦',
    listId: 'default',
    idx: 4,
    cur: 85,
    dur: 299,
    lastSeekAt: 0,
  }
  const sameTrackMsg = {
    title: '七里香',
    singer: '周杰伦',
    listId: 'default',
    idx: 4,
    dur: 299,
  }
  // Pause/resume receiving stale cur=0 keeps local progress
  assert.deepEqual(resolveIncomingProgress(basePrev, { ...sameTrackMsg, cur: 0 }, 10000), { cur: 85, dur: 299 })
  // Valid live cur from updated mobile app synchronizes accurately
  assert.deepEqual(resolveIncomingProgress(basePrev, { ...sameTrackMsg, cur: 87 }, 10000), { cur: 87, dur: 299 })
  // Missing cur/dur fields preserve previous progress on same track
  assert.deepEqual(resolveIncomingProgress(basePrev, { ...sameTrackMsg, dur: undefined }, 10000), { cur: 85, dur: 299 })
  // Switching to another track resets cur to 0
  assert.deepEqual(
    resolveIncomingProgress(basePrev, { title: '晴天', singer: '周杰伦', listId: 'default', idx: 5, cur: 0, dur: 269 }, 10000),
    { cur: 0, dur: 269 }
  )
  // Near track end (single-loop restart) allows cur=0
  assert.deepEqual(
    resolveIncomingProgress({ ...basePrev, cur: 297 }, { ...sameTrackMsg, cur: 0 }, 10000),
    { cur: 0, dur: 299 }
  )
  // Explicit seek_delta back to 0 allows cur=0
  assert.deepEqual(
    resolveIncomingProgress({ ...basePrev, cur: 4, lastSeekAt: 9500 }, { ...sameTrackMsg, cur: 0 }, 10000),
    { cur: 0, dur: 299 }
  )
})
