import { memo, useCallback } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { Icon } from '@/components/common/Icon'
import { BandGlyph } from '@/components/common/Glyphs'
import { confirmDialog, createStyle, exitApp as backHome } from '@/utils/tools'
import { NAV_MENUS } from '@/config/constant'
import type { InitState } from '@/store/common/state'
import commonState from '@/store/common/state'
import { exitApp, setNavActiveId } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { pushBandSettingScreen } from '@/navigation'
import { useBandSnapshot } from '@/core/band/state'

const NAV_WIDTH = 76

const styles = createStyle({
  container: {
    flexGrow: 0,
    borderRightWidth: 0.5,
    paddingBottom: 10,
    width: NAV_WIDTH,
    alignItems: 'center',
  },
  header: {
    paddingTop: 14,
    paddingBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menus: {
    flex: 1,
    width: '100%',
  },
  list: {
    alignItems: 'center',
    paddingVertical: 6,
    gap: 6,
  },
  menuItem: {
    width: 56,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  bandDot: {
    position: 'absolute',
    top: 6,
    right: 12,
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  footer: {
    alignItems: 'center',
    gap: 4,
    paddingTop: 6,
  },
})

const Header = () => {
  const theme = useTheme()
  const statusBarHeight = useStatusbarHeight()
  return (
    <View style={{ paddingTop: statusBarHeight }}>
      <View style={styles.header}>
        <Icon name="logo" color={theme['m3-primary']} size={24} />
      </View>
    </View>
  )
}

type IdType = InitState['navActiveId'] | 'nav_exit' | 'back_home'

const MenuItem = ({ id, icon, onPress }: {
  id: IdType
  icon: string
  onPress: (id: IdType) => void
}) => {
  const activeId = useNavActiveId()
  const theme = useTheme()
  const active = activeId == id

  return (
    <Pressable
      style={[
        styles.menuItem,
        active && { backgroundColor: theme['m3-secondary-container'] },
      ]}
      android_ripple={{ color: theme['c-primary-alpha-800'], borderless: true, radius: 24 }}
      onPress={() => { onPress(id) }}
    >
      <Icon
        name={icon}
        size={20}
        color={active ? theme['m3-on-secondary-container'] : theme['m3-on-surface-variant']}
      />
    </Pressable>
  )
}

const BandRailBtn = memo(() => {
  const theme = useTheme()
  const snap = useBandSnapshot()
  const isConnected = snap.status.state === 'CONNECTED'
  const dotColor = isConnected
    ? '#2E7D32'
    : snap.status.state === 'CONNECTING'
      ? '#ED6C02'
      : snap.status.state === 'ERROR' || snap.status.state === 'NO_PERMISSION'
        ? theme['m3-error']
        : theme['m3-outline']

  const handleOpen = useCallback(() => {
    const id = commonState.componentIds.home
    if (id) pushBandSettingScreen(id)
  }, [])

  return (
    <Pressable
      style={[
        styles.menuItem,
        { backgroundColor: isConnected ? theme['m3-primary-container'] : theme['m3-surface-container-high'] },
      ]}
      onPress={handleOpen}
    >
      <BandGlyph
        size={18}
        color={isConnected ? theme['m3-on-primary-container'] : theme['m3-on-surface-variant']}
        dotColor={isConnected ? '#2E7D32' : dotColor}
      />
      <View style={[styles.bandDot, { backgroundColor: dotColor }]} />
    </Pressable>
  )
})

export default memo(() => {
  const theme = useTheme()
  const showBackBtn = useSettingValue('common.showBackBtn')
  const showExitBtn = useSettingValue('common.showExitBtn')

  const handlePress = (id: IdType) => {
    switch (id) {
      case 'nav_exit':
        void confirmDialog({
          message: global.i18n.t('exit_app_tip'),
          confirmButtonText: global.i18n.t('list_remove_tip_button'),
        }).then(isExit => {
          if (!isExit) return
          exitApp('Exit Btn')
        })
        return
      case 'back_home':
        backHome()
        return
    }

    global.app_event.changeMenuVisible(false)
    setNavActiveId(id)
  }

  return (
    <View style={[styles.container, { backgroundColor: theme['m3-surface-container'], borderRightColor: theme['m3-outline-variant'] }]}>
      <Header />
      <ScrollView style={styles.menus}>
        <View style={styles.list}>
          {NAV_MENUS.map(menu => <MenuItem key={menu.id} id={menu.id} icon={menu.icon} onPress={handlePress} />)}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <BandRailBtn />
        {showBackBtn ? <MenuItem id="back_home" icon="home" onPress={handlePress} /> : null}
        {showExitBtn ? <MenuItem id="nav_exit" icon="exit2" onPress={handlePress} /> : null}
      </View>
    </View>
  )
})
