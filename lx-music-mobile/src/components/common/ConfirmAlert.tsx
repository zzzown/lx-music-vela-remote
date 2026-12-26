import { forwardRef, useImperativeHandle, useRef } from 'react'
import { View, ScrollView } from 'react-native'
import Dialog, { type DialogType } from './Dialog'
import Button from './Button'
import { createStyle } from '@/utils/tools'
import { useI18n } from '@/lang/index'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'

const styles = createStyle({
  main: {
    flexShrink: 1,
    marginTop: 10,
    marginBottom: 20,
  },
  content: {
    flexGrow: 0,
    paddingHorizontal: 24,
  },
  btns: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingBottom: 20,
    paddingHorizontal: 20,
    gap: 10,
  },
  btnsReversedDirection: {
    flexDirection: 'row-reverse',
  },
  btn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    minWidth: 80,
    overflow: 'hidden',
  },
  btnText: {
    fontWeight: '600',
  },
})

export interface ConfirmAlertProps {
  onCancel?: () => void
  onHide?: () => void
  onConfirm?: () => void
  keyHide?: boolean
  bgHide?: boolean
  closeBtn?: boolean
  title?: string
  text?: string
  cancelText?: string
  confirmText?: string
  showConfirm?: boolean
  disabledConfirm?: boolean
  reverseBtn?: boolean
  children?: React.ReactNode | React.ReactNode[]
}

export interface ConfirmAlertType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<ConfirmAlertType, ConfirmAlertProps>(({
  onHide,
  onCancel,
  onConfirm = () => {},
  keyHide,
  bgHide,
  closeBtn,
  title = '',
  text = '',
  cancelText = '',
  confirmText = '',
  showConfirm = true,
  disabledConfirm = false,
  children,
  reverseBtn = false,
}: ConfirmAlertProps, ref) => {
  const theme = useTheme()
  const t = useI18n()

  const dialogRef = useRef<DialogType>(null)

  useImperativeHandle(ref, () => ({
    setVisible(visible: boolean) {
      dialogRef.current?.setVisible(visible)
    },
  }))

  const handleCancel = () => {
    onCancel?.()
    dialogRef.current?.setVisible(false)
  }

  return (
    <Dialog onHide={onHide} keyHide={keyHide} bgHide={bgHide} closeBtn={closeBtn} title={title} ref={dialogRef}>
      <View style={styles.main}>
        <ScrollView style={styles.content} keyboardShouldPersistTaps={'always'}>
          {children ?? <Text color={theme['m3-on-surface-variant']} size={14.5}>{text}</Text>}
        </ScrollView>
      </View>
      <View style={[styles.btns, reverseBtn && styles.btnsReversedDirection]}>
        <Button style={[styles.btn, { backgroundColor: 'transparent' }]} onPress={handleCancel}>
          <Text style={styles.btnText} color={theme['m3-primary']} size={14}>{cancelText || t('cancel')}</Text>
        </Button>
        {showConfirm
          ? <Button style={[styles.btn, { backgroundColor: theme['m3-primary'] }]} onPress={onConfirm} disabled={disabledConfirm}>
              <Text style={styles.btnText} color={theme['m3-on-primary']} size={14}>{confirmText || t('confirm')}</Text>
            </Button>
          : null}
      </View>
    </Dialog>
  )
})
