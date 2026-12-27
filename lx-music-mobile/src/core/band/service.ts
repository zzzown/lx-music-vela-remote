import { LIST_IDS } from '@/config/constant'
import { updateSetting } from '@/core/common'
import { getListMusics } from '@/core/list'
import { pause, play, playList, playNext, playPrev, togglePlay } from '@/core/player/player'
import { getDuration, getPosition, isEmpty, isInitialized } from '@/plugins/player'
import listState from '@/store/list/state'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { bandNative, isBandNativeAvailable } from './native'
import {
  DEFAULT_PAGE_SIZE,
  QUEUE_LIST_ID,
  buildAckMessage,
  buildListsMessage,
  buildStateMessage,
  buildTracksMessage,
  encodeBounded,
  nextPlayMode,
  parseIncomingMessage,
  resolveBandProgress,
  type BandCmdAction,
  type BandIncomingMessage,
  type BandPlayMode,
} from './protocol'
import { getBandSnapshot, pushBandLog, recordBandSync, setBandStatus } from './state'

const PROGRESS_THROTTLE_MS = 2000

let initialized = false
let enabled = false
let lastVolume = 50
let lastProgressPushAt = 0
let statePushSeq = 0
const nativeSubs: Array<{ remove: () => void }> = []
let appEventsBound = false

function resolveCurrentListInfo(): { listId: string, listName: string, idx: number, total: number } {
  const listId = playerState.playInfo.playerListId ?? playerState.playMusicInfo.listId ?? LIST_IDS.DEFAULT
  const found = listState.allList.find(l => l.id === listId)
  const listName = found?.name ?? (listId === LIST_IDS.TEMP ? '临时列表' : '当前队列')
  const list = listState.allMusicList.get(listId) ?? []
  const idx = playerState.playInfo.playerPlayIndex >= 0
    ? playerState.playInfo.playerPlayIndex
    : playerState.playInfo.playIndex
  return {
    listId: listId || '',
    listName,
    idx: typeof idx === 'number' ? idx : -1,
    total: list.length,
  }
}

function getCurrentTrackMeta(): { title: string, singer: string } {
  const pm = playerState.playMusicInfo.musicInfo
  if (pm) {
    const info = 'progress' in pm ? pm.metadata.musicInfo : pm
    return {
      title: info.name || playerState.musicInfo.name || '',
      singer: info.singer || playerState.musicInfo.singer || '',
    }
  }
  return {
    title: playerState.musicInfo.name || '',
    singer: playerState.musicInfo.singer || '',
  }
}

async function sendPayload(payload: object) {
  const json = encodeBounded(payload)
  const res = await bandNative.sendMessage(json)
  if (!res.ok) {
    pushBandLog('warn', `Send failed (${res.code}): ${res.err}`)
  }
  return res.ok
}

async function readCurrentProgress(): Promise<{ cur: number, dur: number }> {
  const cachedCur = playerState.progress.nowPlayTime || 0
  const cachedDur = playerState.progress.maxPlayTime || 0
  const trackId = playerState.musicInfo.id
  if (!trackId || !isInitialized() || isEmpty() || global.lx.gettingUrlId) {
    return { cur: cachedCur, dur: cachedDur }
  }
  try {
    const [livePos, liveDur] = await Promise.all([getPosition(), getDuration()])
    // Guard against track switch while awaiting native TrackPlayer calls.
    if (playerState.musicInfo.id !== trackId || isEmpty() || global.lx.gettingUrlId) {
      return {
        cur: playerState.progress.nowPlayTime || 0,
        dur: playerState.progress.maxPlayTime || 0,
      }
    }
    return resolveBandProgress({ livePos, liveDur, cachedCur, cachedDur })
  } catch {
    return { cur: cachedCur, dur: cachedDur }
  }
}

export async function pushBandState(force = false) {
  if (!enabled) return false
  const snap = getBandSnapshot()
  if (!force && snap.status.state !== 'CONNECTED') return false
  const seq = ++statePushSeq
  const progress = await readCurrentProgress()
  // Drop stale async snapshot if a newer state push was scheduled meanwhile.
  if (seq !== statePushSeq) return false
  const meta = getCurrentTrackMeta()
  const listInfo = resolveCurrentListInfo()
  const payload = buildStateMessage({
    playing: playerState.isPlay,
    title: meta.title || '未播放',
    singer: meta.singer || 'LX Music Band',
    cur: progress.cur,
    dur: progress.dur,
    mode: (settingState.setting['player.togglePlayMethod'] || 'listLoop') as BandPlayMode,
    vol: lastVolume,
    listId: listInfo.listId,
    listName: listInfo.listName,
    idx: listInfo.idx,
    total: listInfo.total,
  })
  return sendPayload(payload)
}

async function handleGetLists(reqId: number) {
  const rawLists: Array<{ id: string, name: string, n: number }> = []
  for (const item of listState.allList) {
    const musics = await getListMusics(item.id)
    rawLists.push({ id: item.id, name: item.name, n: musics.length })
  }
  if (playerState.playInfo.playerListId === LIST_IDS.TEMP) {
    const temp = await getListMusics(LIST_IDS.TEMP)
    if (temp.length > 0) {
      rawLists.unshift({ id: LIST_IDS.TEMP, name: '临时列表', n: temp.length })
    }
  }
  await sendPayload(buildListsMessage(reqId, rawLists))
}

async function handleGetTracks(reqId: number, requestedListId: string, page: number, size: number) {
  const curListInfo = resolveCurrentListInfo()
  const isQueue = requestedListId === QUEUE_LIST_ID
  const targetId = isQueue ? (curListInfo.listId || LIST_IDS.DEFAULT) : requestedListId
  const found = listState.allList.find(l => l.id === targetId)
  const listName = isQueue ? `队列·${curListInfo.listName}` : (found?.name ?? '歌单')
  const musics = await getListMusics(targetId)
  const curIdx = targetId === curListInfo.listId ? curListInfo.idx : -1
  const payload = buildTracksMessage({
    reqId,
    listId: isQueue ? QUEUE_LIST_ID : targetId,
    listName,
    tracks: musics.map(m => ({ name: m.name || '', singer: m.singer || '' })),
    requestedPage: page,
    size: size || DEFAULT_PAGE_SIZE,
    curIdx,
  })
  await sendPayload(payload)
}

async function handlePlayTrack(reqId: number, requestedListId: string, index: number) {
  const curListInfo = resolveCurrentListInfo()
  const targetId = requestedListId === QUEUE_LIST_ID ? (curListInfo.listId || LIST_IDS.DEFAULT) : requestedListId
  const musics = await getListMusics(targetId)
  if (index < 0 || index >= musics.length) {
    await sendPayload(buildAckMessage(reqId, false, '曲目索引无效'))
    return
  }
  await playList(targetId, index)
  await sendPayload(buildAckMessage(reqId, true))
  setTimeout(() => { void pushBandState(true) }, 120)
}

// Extensible command dispatcher (v2 can register toggle_love, etc. here).
const commandHandlers: Record<string, (val?: number) => Promise<void> | void> = {
  toggle: () => { togglePlay() },
  play: () => { play() },
  pause: async() => { await pause() },
  next: async() => { await playNext(false) },
  prev: async() => { await playPrev(false) },
  cycle_mode: () => {
    const next = nextPlayMode(settingState.setting['player.togglePlayMethod'])
    updateSetting({ 'player.togglePlayMethod': next })
  },
  vol_up: async() => {
    lastVolume = await bandNative.adjustVolumePercent(5)
  },
  vol_down: async() => {
    lastVolume = await bandNative.adjustVolumePercent(-5)
  },
  vol_set: async(val?: number) => {
    if (typeof val === 'number') {
      lastVolume = await bandNative.setVolume(val)
    }
  },
  seek_delta: async(val?: number) => {
    const delta = typeof val === 'number' && Number.isFinite(val) ? val : 0
    if (!delta || !playerState.musicInfo.id) return
    const livePos = await getPosition()
    const basePos = livePos > 0 ? livePos : (playerState.progress.nowPlayTime || 0)
    const liveDur = (await getDuration()) || playerState.progress.maxPlayTime || 0
    const target = Math.max(0, liveDur > 0 ? Math.min(liveDur, basePos + delta) : basePos + delta)
    global.app_event.setProgress(target)
  },
}

async function dispatchMessage(msg: BandIncomingMessage) {
  const reqId = typeof msg.reqId === 'number' ? msg.reqId : 0
  recordBandSync(msg.t)
  pushBandLog('info', `RX ${msg.t}`)
  try {
    switch (msg.t) {
      case 'hello':
      case 'get_state':
        lastVolume = await bandNative.getVolume()
        await pushBandState(true)
        break
      case 'cmd': {
        const act = String((msg as { act?: BandCmdAction }).act || '')
        const handler = commandHandlers[act]
        if (!handler) {
          await sendPayload(buildAckMessage(reqId, false, `不支持指令:${act}`))
          return
        }
        await handler((msg as { val?: number }).val)
        await sendPayload(buildAckMessage(reqId, true))
        setTimeout(() => { void pushBandState(true) }, 80)
        break
      }
      case 'get_lists':
        await handleGetLists(reqId)
        break
      case 'get_tracks': {
        const gt = msg as { listId?: string, page?: number, size?: number }
        await handleGetTracks(reqId, String(gt.listId || QUEUE_LIST_ID), Number(gt.page ?? 0), Number(gt.size ?? DEFAULT_PAGE_SIZE))
        break
      }
      case 'play_track': {
        const pt = msg as { listId?: string, index?: number }
        await handlePlayTrack(reqId, String(pt.listId || QUEUE_LIST_ID), Number(pt.index ?? -1))
        break
      }
      default:
        // Ignore unknown future v2 frames gracefully.
        break
    }
  } catch (err: any) {
    const errMsg = err?.message ? String(err.message) : '处理失败'
    pushBandLog('error', `Handler ${msg.t} error: ${errMsg}`)
    await sendPayload(buildAckMessage(reqId, false, errMsg))
  }
}

const onPlayStateChanged = () => { void pushBandState(false) }
const onMusicChanged = () => { void pushBandState(false) }
const onProgressChanged = () => {
  if (!enabled || !playerState.isPlay) return
  const now = Date.now()
  if (now - lastProgressPushAt < PROGRESS_THROTTLE_MS) return
  lastProgressPushAt = now
  void pushBandState(false)
}
const onConfigUpdated = (keys: Array<keyof LX.AppSetting>) => {
  if (keys.includes('player.togglePlayMethod')) {
    void pushBandState(false)
  }
}

function bindAppEvents() {
  if (appEventsBound) return
  appEventsBound = true
  global.state_event.on('playStateChanged', onPlayStateChanged)
  global.state_event.on('playMusicInfoChanged', onMusicChanged)
  global.state_event.on('playerMusicInfoChanged', onMusicChanged)
  global.state_event.on('playInfoChanged', onMusicChanged)
  global.state_event.on('playProgressChanged', onProgressChanged)
  global.state_event.on('configUpdated', onConfigUpdated)
}

function bindNativeEvents() {
  if (nativeSubs.length > 0) return
  const s1 = bandNative.onStatus(status => {
    setBandStatus(status)
    if (status.state === 'CONNECTED' && enabled) {
      void bandNative.getVolume().then(v => {
        lastVolume = v
        void pushBandState(true)
      })
    }
  })
  const s2 = bandNative.onMessage(({ data }) => {
    const parsed = parseIncomingMessage(data)
    if (parsed) {
      void dispatchMessage(parsed)
    } else {
      pushBandLog('warn', 'Unparsed RX: ' + String(data).slice(0, 80))
    }
  })
  const s3 = bandNative.onVolume(({ vol }) => {
    lastVolume = vol
    void pushBandState(false)
  })
  const s4 = bandNative.onLog(entry => {
    pushBandLog(entry.level, entry.msg, entry.ts)
  })
  for (const s of [s1, s2, s3, s4]) {
    if (s) nativeSubs.push(s)
  }
}

export async function initBand(setting: LX.AppSetting) {
  if (!isBandNativeAvailable()) return
  if (!initialized) {
    initialized = true
    bindNativeEvents()
    bindAppEvents()
    lastVolume = await bandNative.getVolume()
    setBandStatus(await bandNative.getStatus())
  }
  enabled = Boolean(setting['band.enable'])
  if (enabled) {
    pushBandLog('info', 'Band interconnect enabled on startup')
    setBandStatus(await bandNative.connect())
  }
}

export async function setBandEnabled(nextEnable: boolean) {
  enabled = nextEnable
  updateSetting({ 'band.enable': nextEnable })
  if (!isBandNativeAvailable()) return
  if (nextEnable) {
    pushBandLog('info', 'Enabling band interconnect...')
    setBandStatus(await bandNative.connect())
  } else {
    pushBandLog('info', 'Disabling band interconnect...')
    setBandStatus(await bandNative.disconnect())
  }
}

export async function reconnectBand() {
  if (!isBandNativeAvailable()) return
  lastVolume = await bandNative.getVolume()
  setBandStatus(await bandNative.connect())
}

export async function requestBandPermission() {
  if (!isBandNativeAvailable()) return
  setBandStatus(await bandNative.requestPermission())
}

export async function sendTestBandState() {
  if (!isBandNativeAvailable()) return false
  lastVolume = await bandNative.getVolume()
  const ok = await pushBandState(true)
  pushBandLog(ok ? 'info' : 'warn', ok ? 'Test state sent' : 'Test state send failed')
  return ok
}
