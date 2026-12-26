import { View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'


interface Props {
  title: string
  children: React.ReactNode | React.ReactNode[]
}

export default ({ title, children }: Props) => {
  const theme = useTheme()

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme['m3-surface-container-low'],
          borderColor: theme['m3-outline-variant'],
        },
      ]}
    >
      <View style={styles.header}>
        <View style={[styles.dot, { backgroundColor: theme['m3-primary'] }]} />
        <Text style={styles.title} size={15} color={theme['m3-primary']}>{title}</Text>
      </View>
      <View style={styles.body}>
        {children}
      </View>
    </View>
  )
}


const styles = createStyle({
  container: {
    borderRadius: 16,
    borderWidth: 0.75,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 12,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  dot: {
    width: 4,
    height: 16,
    borderRadius: 2,
    marginRight: 8,
  },
  title: {
    fontWeight: '600',
  },
  body: {
    gap: 2,
  },
})
