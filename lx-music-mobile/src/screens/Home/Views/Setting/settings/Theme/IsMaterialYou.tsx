import { memo, useEffect, useState } from 'react'
import { View } from 'react-native'

import CheckBoxItem from '../../components/CheckBoxItem'
import { createStyle } from '@/utils/tools'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { refreshTheme } from '@/core/theme'
import { isMaterialYouSupported } from '@/utils/nativeModules/materialYou'

export default memo(() => {
  const t = useI18n()
  const isMaterialYou = useSettingValue('theme.materialYou')
  const [supported, setSupported] = useState(true)

  useEffect(() => {
    let mounted = true
    void isMaterialYouSupported().then(ok => {
      if (mounted) setSupported(ok)
    })
    return () => { mounted = false }
  }, [])

  const handleChange = (enable: boolean) => {
    updateSetting({ 'theme.materialYou': enable })
    void refreshTheme()
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem
        check={supported ? isMaterialYou : false}
        disabled={!supported}
        label={t('setting_basic_theme_material_you')}
        helpTitle={t('setting_basic_theme_material_you')}
        helpDesc={supported ? t('setting_basic_theme_material_you_desc') : t('setting_basic_theme_material_you_unsupported')}
        onChange={handleChange}
      />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
