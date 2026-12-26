import { memo } from 'react'

import { View } from 'react-native'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'

export default memo(({ title, children }: {
  title: string
  children: React.ReactNode | React.ReactNode[]
}) => {
  const theme = useTheme()
  return (
    <View style={styles.container}>
      <Text style={styles.title} size={13.5} color={theme['m3-on-surface-variant']}>{title}</Text>
      {children}
    </View>
  )
})


const styles = createStyle({
  container: {
    paddingHorizontal: 6,
    marginTop: 10,
    marginBottom: 14,
  },
  title: {
    marginBottom: 8,
    fontWeight: '500',
  },
})
