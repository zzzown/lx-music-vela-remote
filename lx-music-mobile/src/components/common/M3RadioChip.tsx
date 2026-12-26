import { memo } from 'react'
import { Pressable, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'
import { CheckMarkGlyph } from './Glyphs'
import { createStyle } from '@/utils/tools'

export interface M3RadioChipProps {
  label: string
  selected: boolean
  onPress: () => void
  disabled?: boolean
  marginRight?: number
  marginBottom?: number
  size?: number
}

export default memo(({
  label,
  selected,
  onPress,
  disabled = false,
  marginRight = 8,
  marginBottom = 8,
  size = 1,
}: M3RadioChipProps) => {
  const theme = useTheme()

  return (
    <Pressable
      onPress={() => {
        if (disabled || selected) return
        onPress()
      }}
      disabled={disabled}
      android_ripple={{ color: theme['c-primary-alpha-800'], borderless: false }}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      style={[
        styles.chip,
        {
          marginRight,
          marginBottom,
          borderRadius: 999,
          borderWidth: selected ? 1 : 1,
          borderColor: selected ? theme['m3-secondary-container'] : theme['m3-outline-variant'],
          backgroundColor: selected ? theme['m3-secondary-container'] : theme['m3-surface-container-low'],
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      {selected ? (
        <View style={styles.checkWrap}>
          <CheckMarkGlyph color={theme['m3-on-secondary-container']} size={11 * size} strokeWidth={2} />
        </View>
      ) : null}
      <Text
        size={13.5 * size}
        color={selected ? theme['m3-on-secondary-container'] : theme['m3-on-surface']}
        style={selected ? styles.selectedText : undefined}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  )
})

const styles = createStyle({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    overflow: 'hidden',
  },
  checkWrap: {
    marginRight: 6,
  },
  selectedText: {
    fontWeight: '600',
  },
})
