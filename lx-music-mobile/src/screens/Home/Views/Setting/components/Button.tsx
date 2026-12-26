import { memo } from 'react'

import Button, { type BtnProps } from '@/components/common/Button'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

type ButtonProps = BtnProps

export default memo(({ disabled, onPress, children, style }: ButtonProps) => {
  const theme = useTheme()

  return (
    <Button
      style={[
        styles.button,
        { backgroundColor: theme['m3-secondary-container'] },
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text size={13.5} color={theme['m3-on-secondary-container']} style={styles.label}>{children}</Text>
    </Button>
  )
})

const styles = createStyle({
  button: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    marginRight: 10,
    marginBottom: 6,
    overflow: 'hidden',
  },
  label: {
    fontWeight: '600',
  },
})
