/* eslint-disable @typescript-eslint/no-var-requires */
import { getUserTheme, saveUserTheme } from '@/utils/data'
import themes from '@/theme/themes/themes'
import settingState from '@/store/setting/state'
import themeState from '@/store/theme/state'
import { isUrl } from '@/utils'
import { privateStorageDirectoryPath } from '@/utils/fs'
import { type ImageSourcePropType } from 'react-native'
import { applyMaterialYouPaletteToTheme, deriveM3TokensFromColors } from '@/theme/m3'
import { getMaterialYouPalette, type MaterialYouPalette } from '@/utils/nativeModules/materialYou'

export const BG_IMAGES = {
  'china_ink.jpg': require('./images/china_ink.jpg') as ImageSourcePropType,
  'jqbg.jpg': require('./images/jqbg.jpg') as ImageSourcePropType,
  'landingMoon.png': require('./images/landingMoon2.png') as ImageSourcePropType,
  'myzcbg.jpg': require('./images/myzcbg.jpg') as ImageSourcePropType,
  'xnkl.png': require('./images/xnkl.png') as ImageSourcePropType,
} as const


let userThemes: LX.Theme[]
export const getAllThemes = async() => {
  // eslint-disable-next-line require-atomic-updates
  userThemes ??= await getUserTheme()
  return {
    themes,
    userThemes,
    dataPath: privateStorageDirectoryPath + '/theme_images',
  }
}

export const saveTheme = async(theme: LX.Theme) => {
  const targetTheme = userThemes.find(t => t.id === theme.id)
  if (targetTheme) Object.assign(targetTheme, theme)
  else userThemes.push(theme)
  await saveUserTheme(userThemes)
}

export const removeTheme = async(id: string) => {
  const index = userThemes.findIndex(t => t.id === id)
  if (index < 0) return
  userThemes.splice(index, 1)
  await saveUserTheme(userThemes)
}

export type LocalTheme = typeof themes[number]
type ColorsKey = keyof LX.Theme['config']['themeColors']
type ExtInfoKey = keyof LX.Theme['config']['extInfo']
const varColorRxp = /^var\((.+)\)$/
export const buildActiveThemeColors = (
  theme: LX.Theme,
  materialYouPalette?: MaterialYouPalette | null,
): LX.ActiveTheme => {
  const effectiveTheme = materialYouPalette
    ? applyMaterialYouPaletteToTheme(theme, materialYouPalette)
    : theme
  let bgImg: ImageSourcePropType | undefined
  if (effectiveTheme.isCustom) {
    if (effectiveTheme.config.extInfo['bg-image']) {
      effectiveTheme.config.extInfo['bg-image'] =
        isUrl(effectiveTheme.config.extInfo['bg-image'])
          ? effectiveTheme.config.extInfo['bg-image']
          : `${privateStorageDirectoryPath}/theme_images/${effectiveTheme.config.extInfo['bg-image']}`
    }
  } else {
    const extInfo = (effectiveTheme as LocalTheme).config.extInfo
    if (extInfo['bg-image']) {
      if (!effectiveTheme.isDark || !settingState.setting['theme.hideBgDark']) bgImg = BG_IMAGES[extInfo['bg-image']]
    }
  }

  const nextExtInfo = { ...effectiveTheme.config.extInfo }

  for (const [k, v] of Object.entries(nextExtInfo) as Array<[ExtInfoKey, LX.Theme['config']['extInfo'][ExtInfoKey]]>) {
    if (!v.startsWith('var(')) continue
    nextExtInfo[k] = effectiveTheme.config.themeColors[v.replace(varColorRxp, '$1') as ColorsKey]
  }

  const m3Tokens = deriveM3TokensFromColors(
    effectiveTheme.config.themeColors['c-primary'],
    effectiveTheme.isDark,
    materialYouPalette,
  )

  return {
    id: effectiveTheme.id,
    name: effectiveTheme.name,
    isDark: effectiveTheme.isDark,
    ...effectiveTheme.config.themeColors,
    ...nextExtInfo,
    ...m3Tokens,
    'c-font': materialYouPalette ? m3Tokens['m3-on-surface'] : effectiveTheme.config.themeColors['c-850'],
    'c-font-label': materialYouPalette ? m3Tokens['m3-on-surface-variant'] : effectiveTheme.config.themeColors['c-450'],
    'c-primary-font': m3Tokens['m3-primary'],
    'c-primary-font-hover': effectiveTheme.config.themeColors['c-primary-alpha-300'],
    'c-primary-font-active': effectiveTheme.config.themeColors['c-primary-dark-100-alpha-200'],
    'c-primary-background': effectiveTheme.config.themeColors['c-primary-light-400-alpha-700'],
    'c-primary-background-hover': effectiveTheme.config.themeColors['c-primary-light-300-alpha-800'],
    'c-primary-background-active': effectiveTheme.config.themeColors['c-primary-light-100-alpha-800'],
    'c-primary-input-background': m3Tokens['m3-surface-container-highest'],
    'c-button-font': m3Tokens['m3-on-secondary-container'],
    'c-button-font-selected': m3Tokens['m3-on-primary'],
    'c-button-background': m3Tokens['m3-secondary-container'],
    'c-button-background-selected': m3Tokens['m3-primary'],
    'c-button-background-hover': effectiveTheme.config.themeColors['c-primary-light-300-alpha-600'],
    'c-button-background-active': effectiveTheme.config.themeColors['c-primary-light-100-alpha-600'],
    'c-list-header-border-bottom': m3Tokens['m3-outline-variant'],
    'c-content-background': m3Tokens['m3-surface'],
    'c-border-background': m3Tokens['m3-outline-variant'],
    'bg-image': bgImg,
  } as const
}


// const copyTheme = (theme: LX.Theme): LX.Theme => {
//   return {
//     ...theme,
//     config: {
//       ...theme.config,
//       extInfo: { ...theme.config.extInfo },
//       themeColors: { ...theme.config.themeColors },
//     },
//   }
// }
// type IDS = LocalTheme['id']
export const getActiveMaterialYouPalette = async(isDark: boolean): Promise<MaterialYouPalette | null> => {
  if (!settingState.setting['theme.materialYou']) return null
  return getMaterialYouPalette(isDark)
}

export const getTheme = async() => {
  // fs.promises.readdir()
  const shouldUseDarkColors = themeState.shouldUseDarkColors
  // let themeId = settingState.setting['theme.id'] == 'auto'
  //   ? shouldUseDarkColors
  //     ? settingState.setting['theme.darkId']
  //     : settingState.setting['theme.lightId']
  //   // : 'china_ink'
  //   : settingState.setting['theme.id']
  let themeId = settingState.setting['common.isAutoTheme'] && shouldUseDarkColors
    ? 'black'
    : settingState.setting['theme.id']
  // themeId = 'naruto'
  // themeId = 'pink'
  // themeId = 'black'
  let theme: LocalTheme | LX.Theme | undefined = themes.find(theme => theme.id == themeId)
  if (!theme) {
    userThemes = await getUserTheme()
    theme = userThemes.find(theme => theme.id == themeId)
    if (!theme) {
      themeId = settingState.setting['theme.id'] == 'auto' && shouldUseDarkColors ? 'black' : 'green'
      theme = themes.find(theme => theme.id == themeId) as LX.Theme
    }
  }

  return theme
}
