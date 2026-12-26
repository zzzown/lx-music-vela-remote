import * as React from 'react'
import {
  Animated,
  type GestureResponderEvent,
  View,
  Pressable,
} from 'react-native'

import { createStyle } from '@/utils/tools'
import { CheckMarkGlyph } from '../Glyphs'

export interface Props {
  status: 'checked' | 'unchecked' | 'indeterminate'
  disabled?: boolean
  onPress?: (e: GestureResponderEvent) => void
  size?: number
  tintColors: {
    true: string
    false: string
  }
}

const ANIMATION_DURATION = 160

const Checkbox = ({
  status,
  disabled,
  size = 1,
  onPress,
  tintColors,
  ...rest
}: Props) => {
  const checked = status === 'checked'
  const indeterminate = status === 'indeterminate'
  const active = checked || indeterminate

  const { current: scaleAnim } = React.useRef<Animated.Value>(
    new Animated.Value(active ? 1 : 0),
  )
  const isFirstRendering = React.useRef<boolean>(true)

  React.useEffect(() => {
    if (isFirstRendering.current) {
      isFirstRendering.current = false
      return
    }
    Animated.timing(scaleAnim, {
      toValue: active ? 1 : 0,
      duration: ANIMATION_DURATION,
      useNativeDriver: true,
    }).start()
  }, [active, scaleAnim])

  const boxSize = Math.round(20 * size)
  const radius = Math.max(4, Math.round(5 * size))

  return (
    <Pressable
      {...rest}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="checkbox"
      accessibilityState={{ disabled, checked }}
      accessibilityLiveRegion="polite"
      style={styles.container}
    >
      <View
        style={{
          width: boxSize,
          height: boxSize,
          borderRadius: radius,
          borderWidth: 2,
          borderColor: active ? tintColors.true : tintColors.false,
          backgroundColor: active ? tintColors.true : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
          {indeterminate ? (
            <View
              style={{
                width: Math.round(10 * size),
                height: 2,
                borderRadius: 1,
                backgroundColor: '#FFFFFF',
              }}
            />
          ) : (
            <CheckMarkGlyph color="#FFFFFF" size={11 * size} strokeWidth={2.2} />
          )}
        </Animated.View>
      </View>
    </Pressable>
  )
}

Checkbox.displayName = 'Checkbox'

const styles = createStyle({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    marginRight: 4,
  },
})

export default Checkbox
