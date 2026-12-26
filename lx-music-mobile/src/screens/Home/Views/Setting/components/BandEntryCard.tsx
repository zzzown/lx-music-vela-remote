import { memo, useCallback } from 'react'
import { Pressable, View } from 'react-native'

import { BandGlyph } from '@/components/common/Glyphs'
import { Icon } from '@/components/common/Icon'
import M3Switch from '@/components/common/M3Switch'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { pushBandSettingScreen } from '@/navigation'
import commonState from '@/store/common/state'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { setBandEnabled } from '@/core/band/service'
import { useBandSnapshot } from '@/core/band/state'

const STATE_LABEL: Record<string, string> = {
  IDLE: '待初始化',
  CONNECTING: '正在连接…',
  NO_DEVICE: '未检测到手环',
  NO_PERMISSION: '待授权权限',
  CONNECTED: '已连接',
  DISCONNECTED: '已断开',
  ERROR: '连接异常',
}

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const isEnable = useSettingValue('band.enable')
  const snap = useBandSnapshot()
  const isConnected = snap.status.state === 'CONNECTED'
  const dotColor = isConnected
    ? '#2E7D32'
    : snap.status.state === 'CONNECTING'
      ? '#ED6C02'
      : snap.status.state === 'ERROR' || snap.status.state === 'NO_PERMISSION'
        ? theme['m3-error']
        : theme['m3-outline']

  const handleOpen = useCallback(() => {
    const id = commonState.componentIds.home
    if (id) pushBandSettingScreen(id)
  }, [])

  const handleToggle = useCallback((next: boolean) => {
    void setBandEnabled(next)
  }, [])

  return (
    <Pressable
      onPress={handleOpen}
      android_ripple={{ color: theme['c-primary-alpha-800'] }}
      style={[
        styles.card,
        {
          backgroundColor: isConnected ? theme['m3-primary-container'] : theme['m3-surface-container'],
          borderColor: isConnected ? theme['m3-primary'] : theme['m3-outline-variant'],
        },
      ]}
    >
      <View
        style={[
          styles.iconBox,
          { backgroundColor: isConnected ? theme['m3-primary'] : theme['m3-secondary-container'] },
        ]}
      >
        <BandGlyph
          size={24}
          color={isConnected ? theme['m3-on-primary'] : theme['m3-on-secondary-container']}
          dotColor={isConnected ? '#A5D6A7' : dotColor}
        />
      </View>
      <View style={styles.info}>
        <Text
          size={15.5}
          color={isConnected ? theme['m3-on-primary-container'] : theme['m3-on-surface']}
          style={styles.title}
        >
          {t('band_setting_title')}
        </Text>
        <View style={styles.subRow}>
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
          <Text
            size={12.5}
            color={isConnected ? theme['m3-on-primary-container'] : theme['m3-on-surface-variant']}
            numberOfLines={1}
          >
            {snap.status.deviceName || 'Xiaomi Band 11'} · {STATE_LABEL[snap.status.state] ?? snap.status.state}
          </Text>
        </View>
      </View>
      <M3Switch value={isEnable} onValueChange={handleToggle} />
      <Icon
        name="chevron-right"
        size={12}
        color={isConnected ? theme['m3-on-primary-container'] : theme['m3-on-surface-variant']}
        style={styles.arrow}
      />
    </Pressable>
  )
})

const styles = createStyle({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 0.75,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 14,
    overflow: 'hidden',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  info: {
    flex: 1,
    paddingRight: 8,
  },
  title: {
    fontWeight: '600',
    marginBottom: 3,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  arrow: {
    marginLeft: 8,
  },
})
