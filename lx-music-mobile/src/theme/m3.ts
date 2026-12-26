import type { MaterialYouPalette } from '@/utils/nativeModules/materialYou'

export interface M3ThemeTokens {
  'm3-primary': string
  'm3-on-primary': string
  'm3-primary-container': string
  'm3-on-primary-container': string
  'm3-secondary': string
  'm3-secondary-container': string
  'm3-on-secondary-container': string
  'm3-surface': string
  'm3-surface-dim': string
  'm3-surface-container-lowest': string
  'm3-surface-container-low': string
  'm3-surface-container': string
  'm3-surface-container-high': string
  'm3-surface-container-highest': string
  'm3-on-surface': string
  'm3-on-surface-variant': string
  'm3-outline': string
  'm3-outline-variant': string
  'm3-error': string
  'm3-on-error': string
  'm3-error-container': string
  'm3-on-error-container': string
  'm3-scrim': string
}

export const M3Shape = {
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  extraLarge: 28,
  full: 999,
} as const

export const M3Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const

export const M3Elevation = {
  level0: 0,
  level1: 1,
  level2: 3,
  level3: 6,
  level4: 8,
  level5: 12,
} as const

type RGB = [number, number, number]

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)))
}

export function parseRgb(input: string, fallback: RGB = [77, 175, 124]): RGB {
  if (!input) return fallback
  const s = input.trim()
  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(s)
  if (rgbMatch) {
    return [
      clampByte(Number(rgbMatch[1])),
      clampByte(Number(rgbMatch[2])),
      clampByte(Number(rgbMatch[3])),
    ]
  }
  const hex = s.startsWith('#') ? s.slice(1) : s
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
    ]
  }
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ]
  }
  return fallback
}

function toRgbStr(rgb: RGB): string {
  return `rgb(${clampByte(rgb[0])}, ${clampByte(rgb[1])}, ${clampByte(rgb[2])})`
}

function toRgbaStr(rgb: RGB, alpha: number): string {
  return `rgba(${clampByte(rgb[0])}, ${clampByte(rgb[1])}, ${clampByte(rgb[2])}, ${alpha.toFixed(2)})`
}

function mixRgb(base: RGB, tint: RGB, ratio: number): RGB {
  const t = Math.max(0, Math.min(1, ratio))
  return [
    clampByte(base[0] * (1 - t) + tint[0] * t),
    clampByte(base[1] * (1 - t) + tint[1] * t),
    clampByte(base[2] * (1 - t) + tint[2] * t),
  ]
}

function relativeLuminance([r, g, b]: RGB): number {
  const lin = [r, g, b].map(v => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}

function pickOnColor(bg: RGB): string {
  return relativeLuminance(bg) > 0.42 ? '#1A1C1B' : '#FFFFFF'
}

export function deriveM3TokensFromColors(
  primaryStr: string,
  isDark: boolean,
  materialYou?: MaterialYouPalette | null,
): M3ThemeTokens {
  if (materialYou) {
    return {
      'm3-primary': materialYou.primary,
      'm3-on-primary': materialYou.onPrimary,
      'm3-primary-container': materialYou.primaryContainer,
      'm3-on-primary-container': materialYou.onPrimaryContainer,
      'm3-secondary': materialYou.secondary,
      'm3-secondary-container': materialYou.secondaryContainer,
      'm3-on-secondary-container': materialYou.onSecondaryContainer,
      'm3-surface': materialYou.surface,
      'm3-surface-dim': materialYou.surfaceDim,
      'm3-surface-container-lowest': materialYou.surfaceContainerLowest,
      'm3-surface-container-low': materialYou.surfaceContainerLow,
      'm3-surface-container': materialYou.surfaceContainer,
      'm3-surface-container-high': materialYou.surfaceContainerHigh,
      'm3-surface-container-highest': materialYou.surfaceContainerHighest,
      'm3-on-surface': materialYou.onSurface,
      'm3-on-surface-variant': materialYou.onSurfaceVariant,
      'm3-outline': materialYou.outline,
      'm3-outline-variant': materialYou.outlineVariant,
      'm3-error': isDark ? '#FFB4AB' : '#BA1A1A',
      'm3-on-error': isDark ? '#690005' : '#FFFFFF',
      'm3-error-container': isDark ? '#93000A' : '#FFDAD6',
      'm3-on-error-container': isDark ? '#FFDAD6' : '#410002',
      'm3-scrim': 'rgba(0, 0, 0, 0.45)',
    }
  }

  const seed = parseRgb(primaryStr)
  if (isDark) {
    const surfaceBase: RGB = [18, 20, 19]
    const primary = mixRgb(seed, [255, 255, 255], 0.34)
    const primaryContainer = mixRgb(seed, [18, 20, 19], 0.56)
    const secondary = mixRgb(seed, [190, 200, 196], 0.45)
    const secondaryContainer = mixRgb(seed, [42, 46, 44], 0.62)
    return {
      'm3-primary': toRgbStr(primary),
      'm3-on-primary': pickOnColor(primary),
      'm3-primary-container': toRgbStr(primaryContainer),
      'm3-on-primary-container': toRgbStr(mixRgb(seed, [255, 255, 255], 0.82)),
      'm3-secondary': toRgbStr(secondary),
      'm3-secondary-container': toRgbStr(secondaryContainer),
      'm3-on-secondary-container': toRgbStr(mixRgb(seed, [240, 245, 242], 0.84)),
      'm3-surface': toRgbStr(mixRgb(surfaceBase, seed, 0.03)),
      'm3-surface-dim': toRgbStr(mixRgb([12, 14, 13], seed, 0.02)),
      'm3-surface-container-lowest': toRgbStr(mixRgb([10, 12, 11], seed, 0.02)),
      'm3-surface-container-low': toRgbStr(mixRgb([24, 27, 26], seed, 0.04)),
      'm3-surface-container': toRgbStr(mixRgb([29, 33, 31], seed, 0.055)),
      'm3-surface-container-high': toRgbStr(mixRgb([36, 40, 38], seed, 0.07)),
      'm3-surface-container-highest': toRgbStr(mixRgb([45, 50, 48], seed, 0.085)),
      'm3-on-surface': '#E6E9E7',
      'm3-on-surface-variant': '#B8C0BC',
      'm3-outline': '#8A938E',
      'm3-outline-variant': toRgbStr(mixRgb([64, 70, 67], seed, 0.08)),
      'm3-error': '#FFB4AB',
      'm3-on-error': '#690005',
      'm3-error-container': '#93000A',
      'm3-on-error-container': '#FFDAD6',
      'm3-scrim': 'rgba(0, 0, 0, 0.52)',
    }
  }

  const white: RGB = [255, 255, 255]
  const surfaceBase: RGB = [247, 249, 248]
  const primary = seed
  const primaryContainer = mixRgb(seed, white, 0.80)
  const secondary = mixRgb(seed, [86, 98, 94], 0.42)
  const secondaryContainer = mixRgb(seed, white, 0.82)
  return {
    'm3-primary': toRgbStr(primary),
    'm3-on-primary': pickOnColor(primary),
    'm3-primary-container': toRgbStr(primaryContainer),
    'm3-on-primary-container': toRgbStr(mixRgb(seed, [18, 22, 20], 0.62)),
    'm3-secondary': toRgbStr(secondary),
    'm3-secondary-container': toRgbStr(secondaryContainer),
    'm3-on-secondary-container': toRgbStr(mixRgb(seed, [20, 26, 24], 0.58)),
    'm3-surface': toRgbStr(mixRgb(surfaceBase, seed, 0.025)),
    'm3-surface-dim': toRgbStr(mixRgb([222, 228, 225], seed, 0.04)),
    'm3-surface-container-lowest': '#FFFFFF',
    'm3-surface-container-low': toRgbStr(mixRgb([242, 245, 243], seed, 0.035)),
    'm3-surface-container': toRgbStr(mixRgb([236, 240, 238], seed, 0.048)),
    'm3-surface-container-high': toRgbStr(mixRgb([230, 235, 232], seed, 0.062)),
    'm3-surface-container-highest': toRgbStr(mixRgb([222, 228, 225], seed, 0.075)),
    'm3-on-surface': '#191C1B',
    'm3-on-surface-variant': '#474F4B',
    'm3-outline': '#767E7A',
    'm3-outline-variant': toRgbStr(mixRgb([196, 204, 200], seed, 0.07)),
    'm3-error': '#BA1A1A',
    'm3-on-error': '#FFFFFF',
    'm3-error-container': '#FFDAD6',
    'm3-on-error-container': '#410002',
    'm3-scrim': 'rgba(0, 0, 0, 0.36)',
  }
}

export function applyMaterialYouPaletteToTheme(
  baseTheme: LX.Theme,
  palette: MaterialYouPalette,
): LX.Theme {
  const isDark = baseTheme.isDark
  const primary = parseRgb(palette.primary)
  const lightTarget: RGB = isDark ? [255, 255, 255] : [255, 255, 255]
  const darkTarget: RGB = [0, 0, 0]
  const nextColors: Record<string, string> = { ...baseTheme.config.themeColors }

  nextColors['c-primary'] = toRgbStr(primary)
  nextColors['c-theme'] = toRgbStr(primary)
  const steps = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]
  const alphas = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1]

  alphas.forEach((alpha, idx) => {
    nextColors[`c-primary-alpha-${(idx + 1) * 100}`] = toRgbaStr(primary, alpha)
  })

  steps.forEach((step, idx) => {
    const ratio = (idx + 1) * 0.085
    const dark = mixRgb(primary, darkTarget, Math.min(0.85, ratio))
    const light = idx === 9
      ? parseRgb(palette.surfaceContainerLowest)
      : mixRgb(primary, isDark ? parseRgb(palette.surface) : lightTarget, Math.min(0.92, ratio))

    nextColors[`c-primary-dark-${step}`] = toRgbStr(dark)
    nextColors[`c-primary-light-${step}`] = toRgbStr(light)
    alphas.forEach((alpha, aIdx) => {
      nextColors[`c-primary-dark-${step}-alpha-${(aIdx + 1) * 100}`] = toRgbaStr(dark, alpha)
      nextColors[`c-primary-light-${step}-alpha-${(aIdx + 1) * 100}`] = toRgbaStr(light, alpha)
    })
  })

  return {
    ...baseTheme,
    id: `${baseTheme.id}__my`,
    name: `${baseTheme.name} (Material You)`,
    config: {
      themeColors: nextColors as unknown as LX.Theme['config']['themeColors'],
      extInfo: {
        ...baseTheme.config.extInfo,
        'c-app-background': palette.surfaceContainer,
        'c-main-background': palette.surface,
        'c-badge-primary': palette.primary,
      },
    },
  }
}
