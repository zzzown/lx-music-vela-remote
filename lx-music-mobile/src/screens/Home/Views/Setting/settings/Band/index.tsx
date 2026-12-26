import { memo, useCallback } from 'react'
import { View } from 'react-native'

import Section from '../../components/Section'
import CheckBoxItem from '../../components/CheckBoxItem'
import Button from '../../components/Button'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle, toast } from '@/utils/tools'
import {
  reconnectBand,
  requestBandPermission,
  sendTestBandState,
  setBandEnabled,
} from '@/core/band/service'
import { useBandSnapshot } from '@/core/band/state'

const STATE_LABEL: Record<string, string> = {
  IDLE: '待初始化',
  CONNECTING: '正在连接…',
  NO_DEVICE: '未检测到已连接手环',
  NO_PERMISSION: '未授权小米运动健康权限',
  CONNECTED: '已连接',
  DISCONNECTED: '已断开',
  ERROR: '连接异常',
}

function formatTs(ts: number): string {
  if (!ts) return '-'
  const d = new Date(ts)
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const isEnable = useSettingValue('band.enable')
  const snap = useBandSnapshot()

  const handleToggle = useCallback((enable: boolean) => {
    void setBandEnabled(enable)
  }, [])

  const handleGrant = useCallback(() => {
    void requestBandPermission().then(() => {
      toast('已发起权限申请，请在小米运动健康弹窗中确认')
    })
  }, [])

  const handleReconnect = useCallback(() => {
    void reconnectBand().then(() => {
      toast('已触发重连')
    })
  }, [])

  const handleTest = useCallback(() => {
    void sendTestBandState().then(ok => {
      toast(ok ? '测试状态已发送至手环' : '发送失败，请检查连接与权限')
    })
  }, [])

  const statusText = STATE_LABEL[snap.status.state] ?? snap.status.state

  return (
    <Section title={t('setting_band')}>
      <CheckBoxItem
        check={isEnable}
        label="启用小米手环 11 互联控播"
        onChange={handleToggle}
      />

      <View style={styles.info}>
        <Text size={13}>包名：{snap.status.packageName || 'cn.toside.music.mobile.band'}</Text>
        <Text size={13}>状态：{statusText}</Text>
        <Text size={13}>设备：{snap.status.deviceName || '未连接'}</Text>
        <Text size={13}>权限：{snap.status.hasPermission ? '已授权' : '待授权'}</Text>
        <Text size={13}>最近通信：{formatTs(snap.lastSyncAt)}{snap.lastMsgIn ? ` (${snap.lastMsgIn})` : ''}</Text>
        {snap.status.lastError ? (
          <Text size={12} color="#e67e22">{snap.status.lastError}</Text>
        ) : null}
      </View>

      <View style={styles.btnRow}>
        <Button onPress={handleGrant}>申请权限</Button>
        <Button onPress={handleReconnect}>重新连接</Button>
        <Button onPress={handleTest}>发送测试</Button>
      </View>

      <View style={styles.tip}>
        <Text size={12} color={theme['c-500']}>
          提示：首次连接需先在手环端通过 AstroBox 安装同包名同签名的「洛雪控播」，并在上方点击「申请权限」。若被小米运动健康拦截，请在运动健康开发者选项的第三方应用权限中放行本应用。
        </Text>
      </View>

      <View style={{ ...styles.logBox, borderColor: theme['c-border-background'] }}>
        <Text size={12} style={styles.logTitle}>最近日志（{snap.logs.length}）</Text>
        {snap.logs.length === 0 ? (
          <Text size={11} color={theme['c-500']}>暂无通信记录</Text>
        ) : (
          snap.logs.slice(0, 12).map((item, idx) => (
            <Text key={`${item.ts}-${idx}`} size={11} numberOfLines={2}>
              [{formatTs(item.ts)}] {item.msg}
            </Text>
          ))
        )}
      </View>
    </Section>
  )
})

const styles = createStyle({
  info: {
    marginLeft: 25,
    marginTop: 6,
    gap: 2,
  },
  btnRow: {
    marginLeft: 25,
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tip: {
    marginLeft: 25,
    marginTop: 8,
    marginRight: 15,
  },
  logBox: {
    marginLeft: 25,
    marginRight: 15,
    marginTop: 10,
    padding: 8,
    borderWidth: 1,
    borderRadius: 4,
    gap: 2,
  },
  logTitle: {
    marginBottom: 4,
    fontWeight: 'bold',
  },
})
