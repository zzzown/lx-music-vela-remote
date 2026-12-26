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
