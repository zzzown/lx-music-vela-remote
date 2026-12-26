import { NativeModules, Platform } from 'react-native'

export interface ScannedAudioFile {
  id: string
  title: string
  artist: string
  album: string
  duration: number
  size: number
  displayName: string
  mimeType: string
  path: string
  contentUri: string
  folderPath: string
  folderName: string
  ext: string
}

interface LocalMediaScannerNativeModule {
  checkAudioPermission: () => Promise<boolean>
  requestAudioPermission: () => Promise<boolean>
  scanMediaStore: (minDurationMs: number) => Promise<ScannedAudioFile[]>
  pickAudioFiles: () => Promise<ScannedAudioFile[]>
}

const nativeMod: LocalMediaScannerNativeModule | null = Platform.OS === 'android'
  ? (NativeModules.LocalMediaScanner as LocalMediaScannerNativeModule | undefined) ?? null
  : null

export const isLocalMediaScannerAvailable = () => nativeMod != null

export const checkAudioPermission = async(): Promise<boolean> => {
  if (!nativeMod) return false
  try {
    return await nativeMod.checkAudioPermission()
  } catch {
    return false
  }
}

export const requestAudioPermission = async(): Promise<boolean> => {
  if (!nativeMod) return false
  try {
    return await nativeMod.requestAudioPermission()
  } catch {
    return false
  }
}

export const scanMediaStoreAudio = async(minDurationMs = 30000): Promise<ScannedAudioFile[]> => {
  if (!nativeMod) return []
  return nativeMod.scanMediaStore(minDurationMs)
}

export const pickLocalAudioFiles = async(): Promise<ScannedAudioFile[]> => {
  if (!nativeMod) return []
  return nativeMod.pickAudioFiles()
}
