export const PROTOCOL_VERSION = 1
export const MAX_PAYLOAD_BYTES = 1800
export const QUEUE_LIST_ID = '__queue__'
export const DEFAULT_PAGE_SIZE = 12
export const MAX_LISTS_COUNT = 24

export const LIMITS = {
  STATE_TITLE: 40,
  STATE_SINGER: 28,
  LIST_NAME: 18,
  TRACK_TITLE: 20,
  TRACK_SINGER: 12,
  ERROR_MSG: 60,
} as const

export type BandPlayMode = 'listLoop' | 'singleLoop' | 'random' | 'list' | 'none'

export type BandCmdAction =
  | 'toggle'
  | 'play'
  | 'pause'
  | 'next'
  | 'prev'
  | 'cycle_mode'
  | 'vol_up'
  | 'vol_down'
  | 'vol_set'
  | 'seek_delta'

export interface BandStatePayload {
  v: 1
  t: 'state'
  playing: boolean
  title: string
  singer: string
  cur: number
  dur: number
  mode: BandPlayMode
  vol: number
  listId: string
  listName: string
  idx: number
  total: number
  ts: number
}

export interface BandListSummary {
  id: string
  name: string
  n: number
}

export interface BandListsPayload {
  v: 1
  t: 'lists'
  reqId: number
  items: BandListSummary[]
}

export interface BandTrackItem {
  i: number
  n: string
  s: string
}

export interface BandTracksPayload {
  v: 1
  t: 'tracks'
  reqId: number
  listId: string
  listName: string
  page: number
  size: number
  total: number
  curIdx: number
  items: BandTrackItem[]
}

export interface BandAckPayload {
  v: 1
  t: 'ack'
  reqId: number
  ok: boolean
  err: string
}

export type BandIncomingMessage =
  | { v: 1, t: 'hello', app?: string, reqId?: number }
  | { v: 1, t: 'cmd', reqId?: number, act: BandCmdAction, val?: number }
  | { v: 1, t: 'get_state', reqId?: number }
  | { v: 1, t: 'get_lists', reqId?: number }
  | { v: 1, t: 'get_tracks', reqId?: number, listId: string, page?: number, size?: number }
  | { v: 1, t: 'play_track', reqId?: number, listId: string, index: number }
  | { v?: number, t: string, [key: string]: unknown }

/**
 * Pure JS UTF-8 byte length calculation (works in RN Hermes, Node, and Vela without TextEncoder).
 */
export function utf8ByteLength(str: string): number {
  let bytes = 0
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    if (code < 0x80) {
      bytes += 1
    } else if (code < 0x800) {
      bytes += 2
    } else if (code >= 0xD800 && code <= 0xDBFF) {
      i += 1
      bytes += 4
    } else {
      bytes += 3
    }
  }
  return bytes
}

export function truncateText(input: unknown, maxChars: number): string {
  const s = typeof input === 'string' ? input.trim() : ''
  if (!s) return ''
  if (s.length <= maxChars) return s
  if (maxChars <= 1) return s.slice(0, maxChars)
  return s.slice(0, maxChars - 1) + '…'
}

export function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val)
  if (!Number.isFinite(num)) return fallback
  return Math.max(min, Math.min(max, Math.round(num)))
}

export function resolveBandProgress(input: {
  livePos?: number | null
  liveDur?: number | null
  cachedCur?: number | null
  cachedDur?: number | null
}): { cur: number, dur: number } {
  const cachedCur = typeof input.cachedCur === 'number' && Number.isFinite(input.cachedCur) && input.cachedCur >= 0
    ? input.cachedCur
    : 0
  const cachedDur = typeof input.cachedDur === 'number' && Number.isFinite(input.cachedDur) && input.cachedDur >= 0
    ? input.cachedDur
    : 0
  const dur = typeof input.liveDur === 'number' && Number.isFinite(input.liveDur) && input.liveDur > 0
    ? input.liveDur
    : cachedDur

  let cur = cachedCur
  if (typeof input.livePos === 'number' && Number.isFinite(input.livePos) && input.livePos >= 0) {
    if (input.livePos > 0 || cachedCur <= 0) {
      cur = input.livePos
    } else if (dur > 0 && cachedCur >= dur - 2) {
      // Allow natural restart to 0 at track end (e.g. singleLoop).
      cur = 0
    } else {
      // Defensive fallback if native player transiently reports 0 while cached progress is non-zero.
      cur = cachedCur
    }
  }
  return {
    cur: dur > 0 ? Math.min(dur, cur) : cur,
    dur,
  }
}

export function nextPlayMode(current: string): 'listLoop' | 'singleLoop' | 'random' {
  switch (current) {
    case 'listLoop':
      return 'singleLoop'
    case 'singleLoop':
      return 'random'
    case 'random':
    case 'list':
    case 'none':
    default:
      return 'listLoop'
  }
}

export function resolvePage(requestedPage: unknown, total: number, size: number, curIdx: number): number {
  const safeSize = Math.max(1, size)
  const totalPages = Math.max(1, Math.ceil(Math.max(0, total) / safeSize))
  const num = typeof requestedPage === 'number' ? requestedPage : Number(requestedPage)
  if (!Number.isFinite(num) || num < 0) {
    if (curIdx >= 0 && curIdx < total) {
      return Math.floor(curIdx / safeSize)
    }
    return 0
  }
  return Math.min(totalPages - 1, Math.max(0, Math.floor(num)))
}

export function parseIncomingMessage(raw: unknown): BandIncomingMessage | null {
  let cur: unknown = raw
  for (let depth = 0; depth < 3; depth++) {
    if (typeof cur === 'string') {
      if (!cur.length) return null
      try {
        cur = JSON.parse(cur)
      } catch {
        return null
      }
      continue
    }
    if (!cur || typeof cur !== 'object') return null
    const obj = cur as Record<string, unknown>
    if (typeof obj.t === 'string') return obj as BandIncomingMessage
    if (obj.data !== undefined) {
      cur = obj.data
      continue
    }
    if (obj.message !== undefined) {
      cur = obj.message
      continue
    }
    return null
  }
  return null
}

export function encodeBounded(payload: object): string {
  return JSON.stringify(payload)
}

export function buildStateMessage(input: {
  playing: boolean
  title: string
  singer: string
  cur: number
  dur: number
  mode: BandPlayMode
  vol: number
  listId: string
  listName: string
  idx: number
  total: number
  ts?: number
}): BandStatePayload {
  return {
    v: PROTOCOL_VERSION,
    t: 'state',
    playing: Boolean(input.playing),
    title: truncateText(input.title, LIMITS.STATE_TITLE),
    singer: truncateText(input.singer, LIMITS.STATE_SINGER),
    cur: clampInt(input.cur, 0, 86400, 0),
    dur: clampInt(input.dur, 0, 86400, 0),
    mode: input.mode || 'listLoop',
    vol: clampInt(input.vol, 0, 100, 0),
    listId: String(input.listId || ''),
    listName: truncateText(input.listName, LIMITS.LIST_NAME),
    idx: clampInt(input.idx, -1, 1000000, -1),
    total: clampInt(input.total, 0, 1000000, 0),
    ts: typeof input.ts === 'number' ? input.ts : Date.now(),
  }
}

export function buildListsMessage(reqId: number, rawLists: Array<{ id: string, name: string, n: number }>): BandListsPayload {
  const items: BandListSummary[] = []
  for (let i = 0; i < rawLists.length && i < MAX_LISTS_COUNT; i++) {
    const l = rawLists[i]
    items.push({
      id: String(l.id),
      name: truncateText(l.name, LIMITS.LIST_NAME),
      n: clampInt(l.n, 0, 1000000, 0),
    })
  }
  const payload: BandListsPayload = {
    v: PROTOCOL_VERSION,
    t: 'lists',
    reqId: clampInt(reqId, 0, 100000000, 0),
    items,
  }
  while (payload.items.length > 0 && utf8ByteLength(JSON.stringify(payload)) > MAX_PAYLOAD_BYTES) {
    payload.items.pop()
  }
  return payload
}

export function buildTracksMessage(input: {
  reqId: number
  listId: string
  listName: string
  tracks: Array<{ name: string, singer: string }>
  requestedPage: number
  size?: number
  curIdx: number
}): BandTracksPayload {
  const size = clampInt(input.size, 1, DEFAULT_PAGE_SIZE, DEFAULT_PAGE_SIZE)
  const total = input.tracks.length
  const page = resolvePage(input.requestedPage, total, size, input.curIdx)
  const start = page * size
  const slice = input.tracks.slice(start, start + size)
  const items: BandTrackItem[] = slice.map((track, offset) => ({
    i: start + offset,
    n: truncateText(track.name, LIMITS.TRACK_TITLE),
    s: truncateText(track.singer, LIMITS.TRACK_SINGER),
  }))

  const payload: BandTracksPayload = {
    v: PROTOCOL_VERSION,
    t: 'tracks',
    reqId: clampInt(input.reqId, 0, 100000000, 0),
    listId: String(input.listId || ''),
    listName: truncateText(input.listName, LIMITS.LIST_NAME),
    page,
    size,
    total,
    curIdx: clampInt(input.curIdx, -1, Math.max(0, total - 1), -1),
    items,
  }

  // First tighten titles/singers if CJK payload exceeds BLE budget.
  if (utf8ByteLength(JSON.stringify(payload)) > MAX_PAYLOAD_BYTES) {
    payload.items = payload.items.map(it => ({
      i: it.i,
      n: truncateText(it.n, 14),
      s: truncateText(it.s, 8),
    }))
  }
  while (payload.items.length > 1 && utf8ByteLength(JSON.stringify(payload)) > MAX_PAYLOAD_BYTES) {
    payload.items.pop()
  }
  return payload
}

export function buildAckMessage(reqId: number, ok: boolean, err = ''): BandAckPayload {
  return {
    v: PROTOCOL_VERSION,
    t: 'ack',
    reqId: clampInt(reqId, 0, 100000000, 0),
    ok: Boolean(ok),
    err: ok ? '' : truncateText(err, LIMITS.ERROR_MSG),
  }
}
