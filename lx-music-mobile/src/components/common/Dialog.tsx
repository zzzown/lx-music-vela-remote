import { useImperativeHandle, forwardRef, useMemo, useRef } from 'react'
import { View, TouchableOpacity } from 'react-native'

import Modal, { type ModalType } from './Modal'
import { Icon } from '@/components/common/Icon'
import { useKeyboard } from '@/utils/hooks'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'

const styles = createStyle({
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalView: {
    width: '100%',
    maxWidth: 420,
    minWidth: '72%',
    maxHeight: '80%',
    borderRadius: 28,
    overflow: 'hidden',
    elevation: 6,
  },
  header: {
    flexGrow: 0,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 6,
    minHeight: 40,
  },
  headerNoTitle: {
    paddingTop: 12,
    paddingBottom: 0,
    minHeight: 24,
  },
  title: {
    flex: 1,
    fontWeight: '600',
    paddingRight: 16,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
})

export interface DialogProps {
  onHide?: () => void
  keyHide?: boolean
  bgHide?: boolean
  closeBtn?: boolean
  title?: string
  children: React.ReactNode | React.ReactNode[]
  height?: number | `${number}%`
}

export interface DialogType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<DialogType, DialogProps>(({
  onHide,
  keyHide = true,
  bgHide = true,
  closeBtn = true,
  title = '',
  children,
  height,
}: DialogProps, ref) => {
  const theme = useTheme()
  const { keyboardShown, keyboardHeight } = useKeyboard()
  const modalRef = useRef<ModalType>(null)

  useImperativeHandle(ref, () => ({
    setVisible(visible: boolean) {
      modalRef.current?.setVisible(visible)
    },
  }))

  const closeBtnComponent = useMemo(() => {
    return closeBtn
      ? <TouchableOpacity
          style={[styles.closeBtn, { backgroundColor: theme['m3-surface-container-highest'] }]}
          onPress={() => modalRef.current?.setVisible(false)}
          hitSlop={6}
        >
          <Icon name="close" color={theme['m3-on-surface-variant']} size={12} />
        </TouchableOpacity>
      : null
  }, [closeBtn, theme])

  return (
    <Modal onHide={onHide} keyHide={keyHide} bgHide={bgHide} bgColor={theme['m3-scrim']} ref={modalRef}>
      <View style={{ ...styles.centeredView, paddingBottom: keyboardShown ? keyboardHeight : 0 }}>
        <View
          style={{
            ...styles.modalView,
            height,
            backgroundColor: theme['m3-surface-container-high'],
            borderWidth: 0.75,
            borderColor: theme['m3-outline-variant'],
          }}
          onStartShouldSetResponder={() => true}
        >
          {(title || closeBtn) ? (
            <View style={[styles.header, !title && styles.headerNoTitle]}>
              <Text style={styles.title} size={18} color={theme['m3-on-surface']} numberOfLines={1}>{title}</Text>
              {closeBtnComponent}
            </View>
          ) : null}
          {children}
        </View>
      </View>
    </Modal>
  )
})
