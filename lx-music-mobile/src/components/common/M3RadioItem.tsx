import { memo, useEffect, useRef } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'
import { createStyle } from '@/utils/tools'

export interface M3RadioItemProps {
  selected: boolean
  label?: string
  children?: React.ReactNode
  onPress: () => void
  disabled?: boolean
  marginBottom?: number
  size?: number
}

export default memo(({
  selected,
  label,
  children,
  onPress,
  disabled = false,
  marginBottom = 2,
  size = 1,
}: M3RadioItemProps) => {
  const theme = useTheme()
  const scaleAnim = useRef(new Animated.Value(selected ? 1 : 0)).current

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: selected ? 1 : 0,
      friction: 7,
      tension: 110,
      useNativeDriver: true,
    }).start()
  }, [selected, scaleAnim])

  const outerSize = 20 * size
  const innerSize = 10 * size

  return (
    <Pressable
      onPress={() => {
        if (disabled) return
        onPress()
      }}
      disabled={disabled}
      android_ripple={{ color: theme['c-primary-alpha-800'] }}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      style={[
        styles.row,
        {
          marginBottom,
          backgroundColor: selected ? theme['m3-secondary-container'] : 'transparent',
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <View
        style={{
          width: outerSize,
          height: outerSize,
          borderRadius: outerSize / 2,
          borderWidth: 2,
          borderColor: selected ? theme['m3-primary'] : theme['m3-on-surface-variant'],
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: 12,
        }}
      >
        <Animated.View
          style={{
            width: innerSize,
            height: innerSize,
            borderRadius: innerSize / 2,
            backgroundColor: theme['m3-primary'],
            transform: [{ scale: scaleAnim }],
          }}
        />
      </View>
      <View style={styles.labelWrap}>
        {label ? (
          <Text
            size={14.5 * size}
            color={selected ? theme['m3-on-secondary-container'] : theme['m3-on-surface']}
            style={selected ? styles.selectedText : undefined}
          >
            {label}
          </Text>
        ) : children}
      </View>
    </Pressable>
  )
})

const styles = createStyle({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  labelWrap: {
    flex: 1,
  },
  selectedText: {
    fontWeight: '600',
  },
})
