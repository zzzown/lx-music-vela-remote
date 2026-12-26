import { View } from 'react-native'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import M3Switch from '@/components/common/M3Switch'
import styles from './style'


export default () => {
  const t = useI18n()
  const isShowLyricProgressSetting = useSettingValue('playDetail.isShowLyricProgressSetting')
  const setShowLyricProgressSetting = (showLyricProgressSetting: boolean) => {
    updateSetting({ 'playDetail.isShowLyricProgressSetting': showLyricProgressSetting })
  }

  return (
    <View style={styles.container}>
      <View style={[styles.content, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <Text style={{ flex: 1, paddingRight: 12 }}>{t('play_detail_setting_show_lyric_progress_setting')}</Text>
        <M3Switch value={isShowLyricProgressSetting} onValueChange={setShowLyricProgressSetting} />
      </View>
    </View>
  )
}

