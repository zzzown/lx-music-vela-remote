import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { NAV_MENUS } from '@/config/constant'
import { useI18n } from '@/lang'
import { useNavActiveId } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useKeyboard } from '@/utils/hooks'
import { useSettingValue } from '@/store/setting/hook'
import { setNavActiveId } from '@/core/common'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const activeId = useNavActiveId()
  const theme = useTheme()
  const { keyboardShown } = useKeyboard()
  const autoHidePlayBar = useSettingValue('common.autoHidePlayBar')

  if (autoHidePlayBar && keyboardShown) return null

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme['m3-surface-container'],
          borderTopColor: theme['m3-outline-variant'],
        },
      ]}
    >
      {NAV_MENUS.map(menu => {
        const active = activeId === menu.id
        return (
          <Pressable
            key={menu.id}
            style={styles.tab}
            android_ripple={{ color: theme['c-primary-alpha-800'], borderless: true, radius: 34 }}
            onPress={() => {
              if (!active) setNavActiveId(menu.id)
            }}
          >
            <View
              style={[
                styles.indicator,
                active && { backgroundColor: theme['m3-secondary-container'] },
              ]}
            >
              <Icon
                name={menu.icon}
                size={19}
                color={active ? theme['m3-on-secondary-container'] : theme['m3-on-surface-variant']}
              />
            </View>
            <Text
              size={11}
              numberOfLines={1}
              color={active ? theme['m3-on-surface'] : theme['m3-on-surface-variant']}
              style={active ? styles.labelActive : styles.label}
            >
              {t(menu.id)}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
})

const styles = createStyle({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 70,
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 4,
    borderTopWidth: 0.5,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  indicator: {
    width: 60,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '400',
  },
  labelActive: {
    fontWeight: '700',
  },
})
