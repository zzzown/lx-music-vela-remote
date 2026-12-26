import themeActions from '@/store/theme/action'
import { getActiveMaterialYouPalette, getTheme } from '@/theme/themes'
import { updateSetting } from './common'
import themeState from '@/store/theme/state'

export const setShouldUseDarkColors = (shouldUseDarkColors: boolean) => {
  themeActions.setShouldUseDarkColors(shouldUseDarkColors)
}

export const applyTheme = (theme: LX.Theme) => {
  void getActiveMaterialYouPalette(theme.isDark).then(palette => {
    themeActions.setTheme(theme, palette)
  })
}

export const applyThemeSync = async(theme: LX.Theme) => {
  const palette = await getActiveMaterialYouPalette(theme.isDark)
  themeActions.setTheme(theme, palette)
}

export const refreshTheme = async() => {
  const theme = await getTheme()
  await applyThemeSync(theme)
}

export const setTheme = (id: string) => {
  updateSetting({ 'theme.id': id })
  void getTheme().then(async theme => {
    await applyThemeSync(theme)
  })
}
