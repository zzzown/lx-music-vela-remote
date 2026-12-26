import { forwardRef, useImperativeHandle, useState } from 'react'
import { Pressable, View } from 'react-native'

import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { type SettingScreenIds } from '../Main'

export interface HeaderProps {
  onShowNavBar: () => void
}
export interface HeaderType {
  setActiveId: (id: SettingScreenIds) => void
}

export default forwardRef<HeaderType, HeaderProps>(({ onShowNavBar }, ref) => {
  const [activeId, setActiveId] = useState(global.lx.settingActiveId)
  const theme = useTheme()
  const t = useI18n()

  useImperativeHandle(ref, () => ({
    setActiveId(id) {
      setActiveId(id)
    },
  }))

  return (
    <Pressable
      onPress={onShowNavBar}
      android_ripple={{ color: theme['c-primary-alpha-800'] }}
      style={[
        styles.currentList,
        {
          backgroundColor: theme['m3-surface-container-low'],
          borderBottomColor: theme['m3-outline-variant'],
        },
      ]}
    >
      <View style={[styles.chip, { backgroundColor: theme['m3-secondary-container'] }]}>
        <Icon color={theme['m3-on-secondary-container']} name="menu" size={14} />
        <Text numberOfLines={1} size={14} style={styles.chipText} color={theme['m3-on-secondary-container']}>
          {t(`setting_${activeId}`)}
        </Text>
      </View>
      <Icon color={theme['m3-on-surface-variant']} name="chevron-right" size={12} />
    </Pressable>
  )
})


const styles = createStyle({
  currentList: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 0.5,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 8,
  },
  chipText: {
    fontWeight: '600',
  },
})
