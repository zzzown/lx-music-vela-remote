import { memo, useMemo } from 'react'
import { View } from 'react-native'
import { useKeyboard } from '@/utils/hooks'

import Pic from './components/Pic'
import Title from './components/Title'
import PlayInfo from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'


export default memo(({ isHome = false }: { isHome?: boolean }) => {
  const { keyboardShown } = useKeyboard()
  const theme = useTheme()
  const autoHidePlayBar = useSettingValue('common.autoHidePlayBar')

  const playerComponent = useMemo(() => (
    <View style={isHome ? styles.homeWrap : undefined}>
      <View
        style={[
          styles.container,
          isHome ? styles.containerFloating : styles.containerDocked,
          {
            backgroundColor: theme['m3-surface-container-high'],
            borderColor: theme['m3-outline-variant'],
          },
        ]}
      >
        <Pic isHome={isHome} />
        <View style={styles.center}>
          <Title isHome={isHome} />
          <PlayInfo isHome={isHome} />
        </View>
        <View style={styles.right}>
          <ControlBtn />
        </View>
      </View>
    </View>
  ), [theme, isHome])

  return autoHidePlayBar && keyboardShown ? null : playerComponent
})


const styles = createStyle({
  homeWrap: {
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 6,
  },
  container: {
    paddingVertical: 6,
    paddingLeft: 8,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 4,
    borderWidth: 0.75,
  },
  containerFloating: {
    borderRadius: 16,
  },
  containerDocked: {
    width: '100%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomWidth: 0,
  },
  center: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 8,
    height: '100%',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
    paddingLeft: 4,
    paddingRight: 6,
  },
})
