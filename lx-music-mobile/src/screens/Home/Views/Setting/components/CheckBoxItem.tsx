import { memo, useCallback, useMemo } from 'react'
import { Pressable, TouchableOpacity, View } from 'react-native'

import type { CheckBoxProps } from '@/components/common/CheckBox'
import M3Switch from '@/components/common/M3Switch'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { createStyle, tipDialog } from '@/utils/tools'

export default memo(({
  check,
  label,
  children,
  onChange,
  helpTitle,
  helpDesc,
  disabled = false,
  size = 1,
}: CheckBoxProps) => {
  const theme = useTheme()

  const handleToggle = useCallback(() => {
    if (disabled) return
    onChange?.(!check)
  }, [disabled, onChange, check])

  const helpComponent = useMemo(() => {
    const handleShowHelp = () => {
      void tipDialog({
        title: helpTitle ?? '',
        message: helpDesc,
        btnText: global.i18n.t('understand'),
      })
    }
    return (helpTitle ?? helpDesc) ? (
      <TouchableOpacity style={styles.helpBtn} onPress={handleShowHelp} hitSlop={8}>
        <Icon size={15 * size} name="help" color={theme['m3-on-surface-variant']} />
      </TouchableOpacity>
    ) : null
  }, [helpTitle, helpDesc, size, theme])

  return (
    <Pressable
      onPress={handleToggle}
      disabled={disabled}
      android_ripple={{ color: theme['c-primary-alpha-800'] }}
      style={[
        styles.row,
        { opacity: disabled ? 0.5 : 1 },
      ]}
    >
      <View style={styles.left}>
        <View style={styles.labelWrap}>
          {label ? (
            <Text
              style={styles.label}
              size={14.5 * size}
              color={disabled ? theme['m3-on-surface-variant'] : theme['m3-on-surface']}
            >
              {label}
            </Text>
          ) : children}
        </View>
        {helpComponent}
      </View>
      <M3Switch value={check} disabled={disabled} onValueChange={onChange} />
    </Pressable>
  )
})

const styles = createStyle({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    overflow: 'hidden',
    minHeight: 48,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 12,
  },
  labelWrap: {
    flexShrink: 1,
  },
  label: {
    lineHeight: 20,
  },
  helpBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    marginLeft: 2,
  },
})
