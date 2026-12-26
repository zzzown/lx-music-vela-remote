import { NativeEventEmitter, NativeModules, Platform } from 'react-native'

export interface BandNativeStatus {
  state: 'IDLE' | 'CONNECTING' | 'NO_DEVICE' | 'NO_PERMISSION' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR'
  deviceId: string
  deviceName: string
  hasPermission: boolean
  lastError: string
  packageName: string
}

export interface BandSendResult {
  ok: boolean
  code: number
  err: string
}

export interface BandLogEntry {
  level: 'info' | 'warn' | 'error'
  msg: string
  ts: number
}

interface BandNativeModule {
  getStatus: () => Promise<BandNativeStatus>
  connect: () => Promise<BandNativeStatus>
  requestPermission: () => Promise<BandNativeStatus>
  disconnect: () => Promise<BandNativeStatus>
  sendMessage: (json: string) => Promise<BandSendResult>
  getVolume: () => Promise<number>
  adjustVolume: (deltaSteps: number) => Promise<number>
  adjustVolumePercent: (deltaPercent: number) => Promise<number>
  setVolume: (percent: number) => Promise<number>
  addListener: (eventName: string) => void
  removeListeners: (count: number) => void
}

const nativeMod: BandNativeModule | null = Platform.OS === 'android'
  ? (NativeModules.BandInterconnect as BandNativeModule | undefined) ?? null
  : null

const emitter = nativeMod ? new NativeEventEmitter(nativeMod) : null

export const isBandNativeAvailable = () => nativeMod != null

export const bandNative = {
  async getStatus(): Promise<BandNativeStatus> {
    if (!nativeMod) {
      return { state: 'ERROR', deviceId: '', deviceName: '', hasPermission: false, lastError: 'Unsupported platform', packageName: '' }
    }
    return nativeMod.getStatus()
  },
  async connect(): Promise<BandNativeStatus> {
    if (!nativeMod) return this.getStatus()
    return nativeMod.connect()
  },
  async requestPermission(): Promise<BandNativeStatus> {
    if (!nativeMod) return this.getStatus()
    return nativeMod.requestPermission()
  },
  async disconnect(): Promise<BandNativeStatus> {
    if (!nativeMod) return this.getStatus()
    return nativeMod.disconnect()
  },
  async sendMessage(json: string): Promise<BandSendResult> {
    if (!nativeMod) return { ok: false, code: -99, err: 'Native module missing' }
    return nativeMod.sendMessage(json)
  },
  async getVolume(): Promise<number> {
    if (!nativeMod) return 0
    return nativeMod.getVolume()
  },
  async adjustVolume(deltaSteps: number): Promise<number> {
    if (!nativeMod) return 0
    return nativeMod.adjustVolume(deltaSteps)
  },
  async adjustVolumePercent(deltaPercent: number): Promise<number> {
    if (!nativeMod) return 0
    return nativeMod.adjustVolumePercent(deltaPercent)
  },
  async setVolume(percent: number): Promise<number> {
    if (!nativeMod) return 0
    return nativeMod.setVolume(percent)
  },
  onStatus(cb: (status: BandNativeStatus) => void) {
    return emitter?.addListener('band:status', cb) ?? null
  },
  onMessage(cb: (payload: { nodeId: string, data: string }) => void) {
    return emitter?.addListener('band:message', cb) ?? null
  },
  onVolume(cb: (payload: { vol: number }) => void) {
    return emitter?.addListener('band:volume', cb) ?? null
  },
  onLog(cb: (entry: BandLogEntry) => void) {
    return emitter?.addListener('band:log', cb) ?? null
  },
}
