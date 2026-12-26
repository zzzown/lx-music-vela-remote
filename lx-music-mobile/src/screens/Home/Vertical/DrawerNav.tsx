import { memo } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useI18n } from '@/lang'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { Icon } from '@/components/common/Icon'
import { confirmDialog, createStyle, exitApp as backHome } from '@/utils/tools'
import { NAV_MENUS } from '@/config/constant'
import type { InitState } from '@/store/common/state'
import { exitApp, setNavActiveId } from '@/core/common'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'

const styles = createStyle({
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  header: {
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 16,
    marginBottom: 10,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTextWrap: {
    marginLeft: 14,
  },
  headerTitle: {
    fontWeight: '700',
  },
  menus: {
    flex: 1,
  },
  list: {
    gap: 4,
    paddingVertical: 4,
  },
  menuItem: {
    flexDirection: 'row',
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 25,
    alignItems: 'center',
    overflow: 'hidden',
  },
  iconContent: {
    width: 24,
    alignItems: 'center',
  },
  text: {
    paddingLeft: 14,
  },
  textActive: {
    fontWeight: '600',
  },
  footer: {
    borderTopWidth: 0.75,
    paddingTop: 8,
    gap: 4,
  },
})

const Header = () => {
  const theme = useTheme()
  const statusBarHeight = useStatusbarHeight()
  return (
    <View style={{ paddingTop: statusBarHeight + 12 }}>
      <View style={[styles.header, { backgroundColor: theme['m3-primary-container'] }]}>
        <Icon name="logo" color={theme['m3-on-primary-container']} size={28} />
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle} size={20} color={theme['m3-on-primary-container']}>LX Music</Text>
          <Text size={11.5} color={theme['m3-on-primary-container']}>Material 3 · Band 11</Text>
        </View>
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
  const t = useI18n()
  const activeId = useNavActiveId()
  const theme = useTheme()
  const active = activeId == id

  return (
    <Pressable
      style={[
        styles.menuItem,
        active && { backgroundColor: theme['m3-secondary-container'] },
      ]}
      android_ripple={{ color: theme['c-primary-alpha-800'] }}
      onPress={() => { onPress(id) }}
    >
      <View style={styles.iconContent}>
        <Icon
          name={icon}
          size={19}
          color={active ? theme['m3-on-secondary-container'] : theme['m3-on-surface-variant']}
        />
      </View>
      <Text
        style={[styles.text, active && styles.textActive]}
        size={14.5}
        color={active ? theme['m3-on-secondary-container'] : theme['m3-on-surface']}
      >
        {t(id)}
      </Text>
    </Pressable>
  )
}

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
    <View style={{ ...styles.container, backgroundColor: theme['m3-surface-container-low'] }}>
      <Header />
      <ScrollView style={styles.menus}>
        <View style={styles.list}>
          {NAV_MENUS.map(menu => <MenuItem key={menu.id} id={menu.id} icon={menu.icon} onPress={handlePress} />)}
        </View>
      </ScrollView>

      {(showBackBtn || showExitBtn) ? (
        <View style={[styles.footer, { borderTopColor: theme['m3-outline-variant'] }]}>
          {showBackBtn ? <MenuItem id="back_home" icon="home" onPress={handlePress} /> : null}
          {showExitBtn ? <MenuItem id="nav_exit" icon="exit2" onPress={handlePress} /> : null}
        </View>
      ) : null}
    </View>
  )
})
