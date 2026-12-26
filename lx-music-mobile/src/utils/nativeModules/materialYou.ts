import { NativeModules, Platform } from 'react-native'

export interface MaterialYouPalette {
  primary: string
  onPrimary: string
  primaryContainer: string
  onPrimaryContainer: string
  secondary: string
  secondaryContainer: string
  onSecondaryContainer: string
  surface: string
  surfaceDim: string
  surfaceContainerLowest: string
  surfaceContainerLow: string
  surfaceContainer: string
  surfaceContainerHigh: string
  surfaceContainerHighest: string
  onSurface: string
  onSurfaceVariant: string
  outline: string
  outlineVariant: string
  seedRgb: string
}

interface MaterialYouNativeModule {
  isSupported: () => Promise<boolean>
  getDynamicPalette: (isDark: boolean) => Promise<MaterialYouPalette | null>
}

const nativeMod: MaterialYouNativeModule | null = Platform.OS === 'android'
  ? (NativeModules.MaterialYou as MaterialYouNativeModule | undefined) ?? null
  : null

let cachedSupported: boolean | null = null

export const isMaterialYouSupported = async(): Promise<boolean> => {
  if (!nativeMod) return false
  if (cachedSupported != null) return cachedSupported
  try {
    cachedSupported = await nativeMod.isSupported()
    return cachedSupported
  } catch {
    cachedSupported = false
    return false
  }
}

export const getMaterialYouPalette = async(isDark: boolean): Promise<MaterialYouPalette | null> => {
  if (!nativeMod) return null
  try {
    return await nativeMod.getDynamicPalette(isDark)
  } catch {
    return null
  }
}
