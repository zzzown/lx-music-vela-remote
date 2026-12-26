import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import DrawerNav from './DrawerNav'
import Header from './Header'
import Main from './Main'
import BottomNavBar from './BottomNavBar'
import PlayerBar from '@/components/player/PlayerBar'
import { useSettingValue } from '@/store/setting/hook'
import { COMPONENT_IDS } from '@/config/constant'
import DrawerLayoutFixed, { type DrawerLayoutFixedType } from '@/components/common/DrawerLayoutFixed'
import { scaleSizeW } from '@/utils/pixelRatio'
import { useTheme } from '@/store/theme/hook'

const MAX_WIDTH = scaleSizeW(300)

const Content = () => {
  const theme = useTheme()
  const drawer = useRef<DrawerLayoutFixedType>(null)
  const drawerLayoutPosition = useSettingValue('common.drawerLayoutPosition')

  useEffect(() => {
    const changeVisible = (visible: boolean) => {
      if (visible) {
        drawer.current?.openDrawer()
      } else {
        drawer.current?.closeDrawer()
      }
    }

    global.app_event.on('changeMenuVisible', changeVisible)

    return () => {
      global.app_event.off('changeMenuVisible', changeVisible)
    }
  }, [])

  const navigationView = () => <DrawerNav />

  return (
    <DrawerLayoutFixed
      ref={drawer}
      widthPercentage={0.76}
      widthPercentageMax={MAX_WIDTH}
      visibleNavNames={[COMPONENT_IDS.home]}
      drawerPosition={drawerLayoutPosition}
      renderNavigationView={navigationView}
    >
      <View style={{ flex: 1, backgroundColor: theme['m3-surface'] }}>
        <Header />
        <Main />
        <PlayerBar isHome />
        <BottomNavBar />
      </View>
    </DrawerLayoutFixed>
  )
}

export default Content
