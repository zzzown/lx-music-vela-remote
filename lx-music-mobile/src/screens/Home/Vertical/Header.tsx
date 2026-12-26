import { memo, useCallback } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { Icon } from '@/components/common/Icon'
import { BandGlyph } from '@/components/common/Glyphs'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { useSettingValue } from '@/store/setting/hook'
import { type InitState as CommonState } from '@/store/common/state'
import commonState from '@/store/common/state'
import SearchTypeSelector from '@/screens/Home/Views/Search/SearchTypeSelector'
import { pushBandSettingScreen } from '@/navigation'
import { useBandSnapshot } from '@/core/band/state'

const headerComponents: Partial<Record<CommonState['navActiveId'], React.ReactNode>> = {
  nav_search: <SearchTypeSelector />,
}

const BandShortcutBtn = memo(() => {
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
    <TouchableOpacity
      style={[
        styles.bandBtn,
        { backgroundColor: isConnected ? theme['m3-primary-container'] : theme['m3-surface-container'] },
      ]}
      onPress={handleOpen}
      activeOpacity={0.7}
      hitSlop={4}
    >
      <BandGlyph
        size={18}
        color={isConnected ? theme['m3-on-primary-container'] : theme['m3-on-surface-variant']}
        dotColor={isConnected ? '#2E7D32' : dotColor}
      />
      <View
        style={[
          styles.statusDot,
          {
            backgroundColor: dotColor,
            borderColor: theme['m3-surface'],
          },
        ]}
      />
    </TouchableOpacity>
  )
})

const Header = () => {
  const theme = useTheme()
  const id = useNavActiveId()
  const t = useI18n()
  const statusBarHeight = useStatusbarHeight()
  const drawerLayoutPosition = useSettingValue('common.drawerLayoutPosition')

  const openMenu = () => {
    global.app_event.changeMenuVisible(true)
  }

  return (
    <>
      <StatusBar />
      <View
        style={{
          ...styles.container,
          height: 56 + statusBarHeight,
          paddingTop: statusBarHeight,
          backgroundColor: theme['m3-surface'],
        }}
      >
        {drawerLayoutPosition == 'left' ? (
          <TouchableOpacity style={styles.menuBtn} onPress={openMenu}>
            <Icon color={theme['m3-on-surface']} name="menu" size={19} />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity style={styles.titleBtn} onPress={openMenu} activeOpacity={0.7}>
          <Text style={styles.title} size={20} color={theme['m3-on-surface']} numberOfLines={1}>
            {t(id)}
          </Text>
        </TouchableOpacity>

        {headerComponents[id] ?? null}
        <BandShortcutBtn />

        {drawerLayoutPosition != 'left' ? (
          <TouchableOpacity style={styles.menuBtn} onPress={openMenu}>
            <Icon color={theme['m3-on-surface']} name="menu" size={19} />
          </TouchableOpacity>
        ) : null}
      </View>
    </>
  )
}

const styles = createStyle({
  container: {
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBtn: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  title: {
    fontWeight: '600',
  },
  bandBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
    marginRight: 4,
  },
  statusDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
})

export default Header
