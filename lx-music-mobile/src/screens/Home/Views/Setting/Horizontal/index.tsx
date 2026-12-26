import { useRef } from 'react'
import { ScrollView, View } from 'react-native'
import NavList from './NavList'
import Main, { type MainType } from '../Main'
import BandEntryCard from '../components/BandEntryCard'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'

const styles = createStyle({
  container: {
    flex: 1,
    flexDirection: 'row',
    borderTopWidth: 0.5,
  },
  nav: {
    height: '100%',
    width: '24%',
    borderRightWidth: 0.5,
  },
  main: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    flex: 0,
  },
})

export default () => {
  const theme = useTheme()
  const mainRef = useRef<MainType>(null)

  return (
    <View style={[styles.container, { borderTopColor: theme['m3-outline-variant'], backgroundColor: theme['m3-surface'] }]}>
      <View style={[styles.nav, { borderRightColor: theme['m3-outline-variant'], backgroundColor: theme['m3-surface-container-low'] }]}>
        <NavList onChangeId={(id) => mainRef.current?.setActiveId(id)} />
      </View>
      <ScrollView keyboardShouldPersistTaps={'always'}>
        <View style={styles.main}>
          <BandEntryCard />
          <Main ref={mainRef} />
        </View>
      </ScrollView>
    </View>
  )
}
