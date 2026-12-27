export const PROTOCOL_VERSION = 1
export const QUEUE_LIST_ID = '__queue__'
export const DEFAULT_PAGE_SIZE = 12

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0))
  const m = Math.floor(s / 60)
  const r = s % 60
  return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r
}

export function formatModeLabel(mode) {
  switch (mode) {
    case 'singleLoop':
      return '单曲'
    case 'random':
      return '随机'
    case 'list':
      return '顺序'
    case 'none':
      return '播完停'
    case 'listLoop':
    default:
      return '循环'
  }
}

export function nextPlayMode(mode) {
  switch (mode) {
    case 'listLoop':
      return 'singleLoop'
    case 'singleLoop':
      return 'random'
    default:
      return 'listLoop'
  }
}

export function parseIncoming(raw) {
  let cur = raw
  for (let depth = 0; depth < 3; depth++) {
    if (typeof cur === 'string') {
      if (!cur.length) return null
      try {
        cur = JSON.parse(cur)
      } catch (e) {
        return null
      }
      continue
    }
    if (!cur || typeof cur !== 'object') return null
    if (typeof cur.t === 'string') return cur
    if (cur.data !== undefined) {
      cur = cur.data
      continue
    }
    if (cur.message !== undefined) {
      cur = cur.message
      continue
    }
    return null
  }
  return null
}

export function isSameTrack(prev, msg) {
  if (!prev || !msg) return false
  const prevTitle = prev.title || ''
  const nextTitle = msg.title || '未播放'
  if (!prevTitle || prevTitle === '未连接' || prevTitle === '未播放') return false
  const prevSinger = prev.singer || ''
  const nextSinger = msg.singer || ''
  const prevListId = prev.listId || ''
  const nextListId = msg.listId || ''
  const prevIdx = typeof prev.idx === 'number' ? prev.idx : -1
  const nextIdx = typeof msg.idx === 'number' ? msg.idx : -1
  return prevTitle === nextTitle && prevSinger === nextSinger && prevListId === nextListId && prevIdx === nextIdx
}

export function resolveIncomingProgress(prev, msg, nowMs) {
  const sameTrack = isSameTrack(prev, msg)
  const prevCur = prev && typeof prev.cur === 'number' && isFinite(prev.cur) && prev.cur >= 0 ? prev.cur : 0
  const prevDur = prev && typeof prev.dur === 'number' && isFinite(prev.dur) && prev.dur >= 0 ? prev.dur : 0

  const hasDur = msg && typeof msg.dur === 'number' && isFinite(msg.dur) && msg.dur >= 0
  const nextDur = hasDur ? msg.dur : (sameTrack ? prevDur : 0)

  const hasCur = msg && typeof msg.cur === 'number' && isFinite(msg.cur) && msg.cur >= 0
  if (!hasCur) {
    return {
      cur: sameTrack ? prevCur : 0,
      dur: nextDur,
    }
  }

  let nextCur = msg.cur
  const now = typeof nowMs === 'number' ? nowMs : Date.now()
  const nearEnd = nextDur > 0 && prevCur >= nextDur - 3
  const recentSeekToZero = Boolean(prev && prev.lastSeekAt && (now - prev.lastSeekAt < 2500) && prevCur <= 5)
  if (sameTrack && nextCur === 0 && prevCur > 2 && !nearEnd && !recentSeekToZero) {
    nextCur = prevCur
  }

  return {
    cur: nextDur > 0 ? Math.min(nextDur, nextCur) : nextCur,
    dur: nextDur,
  }
}

export function buildHello() {
  return { v: PROTOCOL_VERSION, t: 'hello', app: 'band11' }
}

export function buildCmd(reqId, act, val) {
  const msg = { v: PROTOCOL_VERSION, t: 'cmd', reqId: reqId, act: act }
  if (typeof val === 'number') msg.val = val
  return msg
}

export function buildGetState(reqId) {
  return { v: PROTOCOL_VERSION, t: 'get_state', reqId: reqId }
}

export function buildGetLists(reqId) {
  return { v: PROTOCOL_VERSION, t: 'get_lists', reqId: reqId }
}

export function buildGetTracks(reqId, listId, page, size) {
  return {
    v: PROTOCOL_VERSION,
    t: 'get_tracks',
    reqId: reqId,
    listId: listId,
    page: typeof page === 'number' ? page : 0,
    size: typeof size === 'number' ? size : DEFAULT_PAGE_SIZE,
  }
}

export function buildPlayTrack(reqId, listId, index) {
  return {
    v: PROTOCOL_VERSION,
    t: 'play_track',
    reqId: reqId,
    listId: listId,
    index: index,
  }
}
