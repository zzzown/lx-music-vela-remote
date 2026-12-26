import { memo, useCallback, useEffect } from 'react'
import { Pressable, ScrollView, TouchableOpacity, View } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { Navigation } from 'react-native-navigation'

import { Icon } from '@/components/common/Icon'
import { BandGlyph } from '@/components/common/Glyphs'
import M3Switch from '@/components/common/M3Switch'
import StatusBar from '@/components/common/StatusBar'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { COMPONENT_IDS } from '@/config/constant'
import { setComponentId } from '@/core/common'
import { useStatusbarHeight } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle, toast } from '@/utils/tools'
import {
  reconnectBand,
  requestBandPermission,
  sendTestBandState,
  setBandEnabled,
} from '@/core/band/service'
import { clearBandLogs, useBandSnapshot } from '@/core/band/state'

const STATE_LABEL: Record<string, string> = {
  IDLE: '待初始化',
  CONNECTING: '正在连接…',
  NO_DEVICE: '未检测到已连接手环',
  NO_PERMISSION: '未授权小米运动健康权限',
  CONNECTED: '已连接',
  DISCONNECTED: '已断开',
  ERROR: '连接异常',
}

function getStatusColor(state: string, primary: string, error: string): string {
  switch (state) {
    case 'CONNECTED': return '#2E7D32'
    case 'CONNECTING': return '#ED6C02'
    case 'NO_PERMISSION':
    case 'ERROR': return error
    default: return primary
  }
}

function formatTs(ts: number): string {
  if (!ts) return '-'
  const d = new Date(ts)
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export default memo(({ componentId }: { componentId: string }) => {
  const t = useI18n()
  const theme = useTheme()
  const statusBarHeight = useStatusbarHeight()
  const isEnable = useSettingValue('band.enable')
  const snap = useBandSnapshot()

  useEffect(() => {
    setComponentId(COMPONENT_IDS.bandSetting, componentId)
  }, [componentId])

  const handleBack = useCallback(() => {
    void Navigation.pop(componentId)
  }, [componentId])

  const handleToggle = useCallback((enable: boolean) => {
    void setBandEnabled(enable)
  }, [])

  const handleGrant = useCallback(() => {
    void requestBandPermission().then(() => {
      toast(t('band_setting_permission_requested'))
    })
  }, [t])

  const handleReconnect = useCallback(() => {
    void reconnectBand().then(() => {
      toast(t('band_setting_reconnecting'))
    })
  }, [t])

  const handleTest = useCallback(() => {
    void sendTestBandState().then(ok => {
      toast(ok ? t('band_setting_test_ok') : t('band_setting_test_fail'))
    })
  }, [t])

  const handleCopyLogs = useCallback(() => {
    if (!snap.logs.length) {
      toast(t('band_setting_logs_empty'))
      return
    }
    const text = snap.logs
      .map(item => `[${formatTs(item.ts)}] [${item.level.toUpperCase()}] ${item.msg}`)
      .join('\n')
    Clipboard.setString(text)
    toast(t('band_setting_logs_copied'))
  }, [snap.logs, t])

  const handleClearLogs = useCallback(() => {
    clearBandLogs()
    toast(t('band_setting_logs_cleared'))
  }, [t])

  const statusText = STATE_LABEL[snap.status.state] ?? snap.status.state
  const statusColor = getStatusColor(snap.status.state, theme['m3-on-surface-variant'], theme['m3-error'])
  const isConnected = snap.status.state === 'CONNECTED'

  return (
    <View style={[styles.screen, { backgroundColor: theme['m3-surface'] }]}>
      <StatusBar />
      <View
        style={[
          styles.topBar,
          {
            paddingTop: statusBarHeight,
            height: 56 + statusBarHeight,
            backgroundColor: theme['m3-surface'],
            borderBottomColor: theme['m3-outline-variant'],
          },
        ]}
      >
        <TouchableOpacity style={styles.iconBtn} onPress={handleBack} hitSlop={6}>
          <Icon name="chevron-left" size={18} color={theme['m3-on-surface']} />
        </TouchableOpacity>
        <Text size={19} color={theme['m3-on-surface']} style={styles.topTitle} numberOfLines={1}>
          {t('band_setting_title')}
        </Text>
        <TouchableOpacity style={styles.iconBtn} onPress={handleReconnect} hitSlop={6}>
          <Icon name="available_updates" size={18} color={theme['m3-on-surface-variant']} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Hero Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: isConnected ? theme['m3-primary-container'] : theme['m3-surface-container-low'],
              borderColor: isConnected ? theme['m3-primary'] : theme['m3-outline-variant'],
            },
          ]}
        >
          <View style={styles.heroTop}>
            <View
              style={[
                styles.heroIconWrap,
                {
                  backgroundColor: isConnected ? theme['m3-primary'] : theme['m3-secondary-container'],
                },
              ]}
            >
              <BandGlyph
                size={30}
                color={isConnected ? theme['m3-on-primary'] : theme['m3-on-secondary-container']}
                dotColor={isConnected ? '#A5D6A7' : statusColor}
              />
            </View>
            <View style={styles.heroInfo}>
              <Text
                size={17}
                color={isConnected ? theme['m3-on-primary-container'] : theme['m3-on-surface']}
                style={styles.heroTitle}
                numberOfLines={1}
              >
                {snap.status.deviceName || t('band_setting_device_default')}
              </Text>
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                <Text size={13} color={isConnected ? theme['m3-on-primary-container'] : theme['m3-on-surface-variant']}>
                  {statusText}
                </Text>
              </View>
              <Text size={11.5} color={isConnected ? theme['m3-on-primary-container'] : theme['m3-on-surface-variant']} style={styles.syncMeta}>
                {t('band_setting_last_sync')}：{formatTs(snap.lastSyncAt)}
                {snap.lastMsgIn ? ` · ${snap.lastMsgIn}` : ''}
              </Text>
            </View>
            <M3Switch value={isEnable} onValueChange={handleToggle} />
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={handleGrant}
            android_ripple={{ color: 'rgba(255,255,255,0.22)' }}
            style={[styles.primaryBtn, { backgroundColor: theme['m3-primary'] }]}
          >
            <Text size={13.5} color={theme['m3-on-primary']} style={styles.btnLabel}>
              {t('band_setting_btn_grant')}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleReconnect}
            android_ripple={{ color: theme['c-primary-alpha-800'] }}
            style={[styles.tonalBtn, { backgroundColor: theme['m3-secondary-container'] }]}
          >
            <Text size={13.5} color={theme['m3-on-secondary-container']} style={styles.btnLabel}>
              {t('band_setting_btn_reconnect')}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleTest}
            android_ripple={{ color: theme['c-primary-alpha-800'] }}
            style={[
              styles.outlinedBtn,
              {
                borderColor: theme['m3-outline'],
                backgroundColor: theme['m3-surface-container-low'],
              },
            ]}
          >
            <Text size={13.5} color={theme['m3-primary']} style={styles.btnLabel}>
              {t('band_setting_btn_test')}
            </Text>
          </Pressable>
        </View>

        {snap.status.lastError ? (
          <View style={[styles.errorCard, { backgroundColor: theme['m3-error-container'] }]}>
            <Text size={12.5} color={theme['m3-on-error-container']} style={styles.errorTitle}>
              {t('band_setting_last_error')}
            </Text>
            <Text size={12.5} color={theme['m3-on-error-container']}>
              {snap.status.lastError}
            </Text>
          </View>
        ) : null}

        {/* Details Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme['m3-surface-container-low'],
              borderColor: theme['m3-outline-variant'],
            },
          ]}
        >
          <Text size={14} color={theme['m3-primary']} style={styles.cardTitle}>
            {t('band_setting_details_title')}
          </Text>
          <DetailRow label={t('band_setting_pkg_label')} value={snap.status.packageName || 'cn.toside.music.mobile.band'} />
          <DetailRow label={t('band_setting_perm_label')} value={snap.status.hasPermission ? '已授权' : '待授权'} />
          <DetailRow label={t('band_setting_device_id_label')} value={snap.status.deviceId || '-'} last />
        </View>

        {/* Guide Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme['m3-surface-container-low'],
              borderColor: theme['m3-outline-variant'],
            },
          ]}
        >
          <Text size={14} color={theme['m3-primary']} style={styles.cardTitle}>
            {t('band_setting_guide_title')}
          </Text>
          <GuideStep index="1" text={t('band_setting_guide_step1')} />
          <GuideStep index="2" text={t('band_setting_guide_step2')} />
          <GuideStep index="3" text={t('band_setting_guide_step3')} last />
        </View>

        {/* Logs Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme['m3-surface-container-low'],
              borderColor: theme['m3-outline-variant'],
            },
          ]}
        >
          <View style={styles.logHeader}>
            <Text size={14} color={theme['m3-primary']} style={styles.cardTitleNoMargin}>
              {t('band_setting_logs_title')}（{snap.logs.length}）
            </Text>
            <View style={styles.logBtns}>
              <Pressable
                onPress={handleCopyLogs}
                style={[styles.miniBtn, { backgroundColor: theme['m3-secondary-container'] }]}
              >
                <Text size={12} color={theme['m3-on-secondary-container']}>{t('band_setting_copy')}</Text>
              </Pressable>
              <Pressable
                onPress={handleClearLogs}
                style={[styles.miniBtn, { backgroundColor: theme['m3-surface-container-highest'] }]}
              >
                <Text size={12} color={theme['m3-on-surface-variant']}>{t('band_setting_clear')}</Text>
              </Pressable>
            </View>
          </View>
          {snap.logs.length === 0 ? (
            <Text size={12.5} color={theme['m3-on-surface-variant']} style={styles.emptyLog}>
              {t('band_setting_logs_empty')}
            </Text>
          ) : (
            <View style={styles.logList}>
              {snap.logs.map((item, idx) => {
                const levelColor = item.level === 'error'
                  ? theme['m3-error']
                  : item.level === 'warn'
                    ? '#D97706'
                    : theme['m3-on-surface-variant']
                return (
                  <View key={`${item.ts}-${idx}`} style={[styles.logItem, idx > 0 && { borderTopWidth: 0.5, borderTopColor: theme['m3-outline-variant'] }]}>
                    <Text size={11} color={levelColor} numberOfLines={3}>
                      [{formatTs(item.ts)}] [{item.level.toUpperCase()}] {item.msg}
                    </Text>
                  </View>
                )
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  )
})

const DetailRow = memo(({ label, value, last }: { label: string, value: string, last?: boolean }) => {
  const theme = useTheme()
  return (
    <View style={[styles.detailRow, !last && { borderBottomWidth: 0.5, borderBottomColor: theme['m3-outline-variant'] }]}>
      <Text size={13} color={theme['m3-on-surface-variant']}>{label}</Text>
      <Text size={13} color={theme['m3-on-surface']} style={styles.detailValue} numberOfLines={1}>{value}</Text>
    </View>
  )
})

const GuideStep = memo(({ index, text, last }: { index: string, text: string, last?: boolean }) => {
  const theme = useTheme()
  return (
    <View style={[styles.guideRow, !last && { marginBottom: 10 }]}>
      <View style={[styles.stepBadge, { backgroundColor: theme['m3-secondary-container'] }]}>
        <Text size={11.5} color={theme['m3-on-secondary-container']} style={styles.stepNum}>{index}</Text>
      </View>
      <Text size={13} color={theme['m3-on-surface']} style={styles.guideText}>{text}</Text>
    </View>
  )
})

const styles = createStyle({
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    marginLeft: 6,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  heroCard: {
    borderRadius: 24,
    borderWidth: 0.75,
    padding: 18,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  heroInfo: {
    flex: 1,
    paddingRight: 10,
  },
  heroTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  syncMeta: {
    marginTop: 4,
    opacity: 0.85,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  primaryBtn: {
    flexGrow: 1,
    minWidth: 96,
    height: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  tonalBtn: {
    flexGrow: 1,
    minWidth: 96,
    height: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  outlinedBtn: {
    flexGrow: 1,
    minWidth: 96,
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  btnLabel: {
    fontWeight: '600',
  },
  errorCard: {
    borderRadius: 16,
    padding: 14,
    gap: 4,
  },
  errorTitle: {
    fontWeight: '700',
  },
  card: {
    borderRadius: 18,
    borderWidth: 0.75,
    padding: 16,
  },
  cardTitle: {
    fontWeight: '600',
    marginBottom: 10,
  },
  cardTitleNoMargin: {
    fontWeight: '600',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  detailValue: {
    maxWidth: '62%',
    textAlign: 'right',
    fontWeight: '500',
  },
  guideRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNum: {
    fontWeight: '700',
  },
  guideText: {
    flex: 1,
    lineHeight: 20,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  logBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  miniBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  emptyLog: {
    paddingVertical: 10,
    textAlign: 'center',
  },
  logList: {
    gap: 0,
  },
  logItem: {
    paddingVertical: 7,
  },
})
