import { memo, useEffect, useRef } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { CheckMarkGlyph } from './Glyphs'

export interface M3SwitchProps {
  value: boolean
  onValueChange?: (next: boolean) => void
  disabled?: boolean
}

const TRACK_W = 52
const TRACK_H = 32
const THUMB_ON = 24
const THUMB_OFF = 16
const TRAVEL = TRACK_W - TRACK_H // 20px

export default memo(({ value, onValueChange, disabled = false }: M3SwitchProps) => {
  const theme = useTheme()
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current

  useEffect(() => {
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      friction: 7,
      tension: 90,
      useNativeDriver: false,
    }).start()
  }, [value, anim])

  const translateX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [6, TRACK_W - THUMB_ON - 4],
  })
  const thumbSize = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [THUMB_OFF, THUMB_ON],
  })
  const checkOpacity = anim.interpolate({
    inputRange: [0.45, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  })

  const trackBg = disabled
    ? (value ? theme['m3-on-surface'] : theme['m3-surface-container-highest'])
    : (value ? theme['m3-primary'] : theme['m3-surface-container-highest'])
  const trackBorder = disabled
    ? theme['m3-outline-variant']
    : (value ? theme['m3-primary'] : theme['m3-outline'])
  const thumbColor = disabled
    ? theme['m3-surface']
    : (value ? theme['m3-on-primary'] : theme['m3-outline'])
  const checkColor = disabled ? theme['m3-on-surface'] : theme['m3-primary']

  // Keep reference to TRAVEL to satisfy lint clarity
  void TRAVEL

  return (
    <Pressable
      onPress={() => {
        if (disabled || !onValueChange) return
        onValueChange(!value)
      }}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      style={{ opacity: disabled ? 0.45 : 1 }}
    >
      <View
        style={{
          width: TRACK_W,
          height: TRACK_H,
          borderRadius: TRACK_H / 2,
          borderWidth: value ? 0 : 2,
          borderColor: trackBorder,
          backgroundColor: trackBg,
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <Animated.View
          style={{
            position: 'absolute',
            left: translateX,
            width: thumbSize,
            height: thumbSize,
            borderRadius: THUMB_ON / 2,
            backgroundColor: thumbColor,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Animated.View style={{ opacity: checkOpacity }}>
            <CheckMarkGlyph color={checkColor} size={11} strokeWidth={2.2} />
          </Animated.View>
        </Animated.View>
      </View>
    </Pressable>
  )
})
