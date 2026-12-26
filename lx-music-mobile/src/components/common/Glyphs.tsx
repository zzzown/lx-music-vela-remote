import { memo } from 'react'
import { View } from 'react-native'

export const CheckMarkGlyph = memo(({ color = '#FFFFFF', size = 12, strokeWidth = 2 }: {
  color?: string
  size?: number
  strokeWidth?: number
}) => {
  const w = Math.round(size * 0.95)
  const h = Math.round(size * 0.52)
  return (
    <View
      style={{
        width: w,
        height: h,
        borderLeftWidth: strokeWidth,
        borderBottomWidth: strokeWidth,
        borderColor: color,
        transform: [{ rotate: '-45deg' }, { translateY: -Math.max(1, size * 0.08) }],
      }}
    />
  )
})

export const BandGlyph = memo(({ color = '#1A1C1B', size = 20, dotColor }: {
  color?: string
  size?: number
  dotColor?: string
}) => {
  const strapW = Math.max(6, Math.round(size * 0.42))
  const strapH = Math.max(3, Math.round(size * 0.2))
  const bodyW = Math.max(10, Math.round(size * 0.6))
  const bodyH = Math.max(13, Math.round(size * 0.72))
  const borderW = size >= 28 ? 2.4 : 1.7
  const screenDot = Math.max(3, Math.round(size * 0.16))

  return (
    <View style={{ width: size, height: size + 2, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: strapW,
          height: strapH,
          borderTopLeftRadius: strapW / 3,
          borderTopRightRadius: strapW / 3,
          backgroundColor: color,
          opacity: 0.75,
        }}
      />
      <View
        style={{
          width: bodyW,
          height: bodyH,
          borderRadius: bodyW / 2.2,
          borderWidth: borderW,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          marginVertical: -1,
        }}
      >
        <View
          style={{
            width: Math.max(2, Math.round(bodyW * 0.42)),
            height: Math.max(1.5, Math.round(bodyH * 0.12)),
            borderRadius: 2,
            backgroundColor: dotColor ?? color,
            marginBottom: Math.max(1.5, Math.round(size * 0.06)),
          }}
        />
        <View
          style={{
            width: screenDot,
            height: screenDot,
            borderRadius: screenDot / 2,
            backgroundColor: dotColor ?? color,
            opacity: 0.85,
          }}
        />
      </View>
      <View
        style={{
          width: strapW,
          height: strapH,
          borderBottomLeftRadius: strapW / 3,
          borderBottomRightRadius: strapW / 3,
          backgroundColor: color,
          opacity: 0.75,
        }}
      />
    </View>
  )
})
