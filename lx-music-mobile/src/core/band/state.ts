import { useEffect, useState } from 'react'
import type { BandLogEntry, BandNativeStatus } from './native'

export interface BandSnapshot {
  status: BandNativeStatus
  lastSyncAt: number
  lastMsgIn: string
  logs: BandLogEntry[]
}

const MAX_LOGS = 30

const snapshot: BandSnapshot = {
  status: {
    state: 'IDLE',
    deviceId: '',
    deviceName: '',
    hasPermission: false,
    lastError: '',
    packageName: 'cn.toside.music.mobile.band',
  },
  lastSyncAt: 0,
  lastMsgIn: '',
  logs: [],
}

const listeners = new Set<(next: BandSnapshot) => void>()

function emit() {
  const copy: BandSnapshot = {
    status: { ...snapshot.status },
    lastSyncAt: snapshot.lastSyncAt,
    lastMsgIn: snapshot.lastMsgIn,
    logs: [...snapshot.logs],
  }
  listeners.forEach(fn => { fn(copy) })
}

export function setBandStatus(status: BandNativeStatus) {
  snapshot.status = { ...status }
  emit()
}

export function recordBandSync(msgType?: string) {
  snapshot.lastSyncAt = Date.now()
  if (msgType) snapshot.lastMsgIn = msgType
  emit()
}

export function pushBandLog(level: BandLogEntry['level'], msg: string, ts = Date.now()) {
  snapshot.logs.unshift({ level, msg, ts })
  if (snapshot.logs.length > MAX_LOGS) {
    snapshot.logs.length = MAX_LOGS
  }
  emit()
}

export function clearBandLogs() {
  snapshot.logs.length = 0
  emit()
}

export function getBandSnapshot(): BandSnapshot {
  return {
    status: { ...snapshot.status },
    lastSyncAt: snapshot.lastSyncAt,
    lastMsgIn: snapshot.lastMsgIn,
    logs: [...snapshot.logs],
  }
}

export function useBandSnapshot(): BandSnapshot {
  const [state, setState] = useState<BandSnapshot>(() => getBandSnapshot())
  useEffect(() => {
    const handler = (next: BandSnapshot) => { setState(next) }
    listeners.add(handler)
    setState(getBandSnapshot())
    return () => { listeners.delete(handler) }
  }, [])
  return state
}
