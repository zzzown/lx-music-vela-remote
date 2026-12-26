import { buildActiveThemeColors } from '@/theme/themes'
import type { MaterialYouPalette } from '@/utils/nativeModules/materialYou'
import state from './state'


export default {
  setTheme(theme: LX.Theme, materialYouPalette?: MaterialYouPalette | null) {
    state.theme = buildActiveThemeColors(theme, materialYouPalette)
    // ThemeContext.displayName
    global.state_event.themeUpdated(state.theme)
  },
  setShouldUseDarkColors(shouldUseDarkColors: boolean) {
    if (state.shouldUseDarkColors == shouldUseDarkColors) return
    state.shouldUseDarkColors = shouldUseDarkColors
  },
}

