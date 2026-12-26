import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { Pressable, TouchableOpacity, View } from 'react-native'

import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { useActiveListId, useListFetching } from '@/store/list/hook'
import listState from '@/store/list/state'
import commonState from '@/store/common/state'
import { createStyle } from '@/utils/tools'
import { getListPrevSelectId } from '@/utils/data'
import { setActiveList } from '@/core/list'
import Text from '@/components/common/Text'
import { LIST_IDS } from '@/config/constant'
import Loading from '@/components/common/Loading'
import { useSettingValue } from '@/store/setting/hook'
import { pushLocalImportScreen } from '@/navigation'
import { useI18n } from '@/lang'

export interface ActiveListProps {
  onShowSearchBar: () => void
  onScrollToTop: () => void
}
export interface ActiveListType {
  setVisibleBar: (visible: boolean) => void
}

export default forwardRef<ActiveListType, ActiveListProps>(({ onShowSearchBar, onScrollToTop }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const currentListId = useActiveListId()
  const fetching = useListFetching(currentListId)
  const langId = useSettingValue('common.langId')
  const currentListName = useMemo(() => {
    switch (currentListId) {
      case LIST_IDS.TEMP:
        return global.i18n.t('list_name_temp')
      case LIST_IDS.DEFAULT:
        return global.i18n.t('list_name_default')
      case LIST_IDS.LOVE:
        return global.i18n.t('list_name_love')
      default:
        return listState.allList.find(l => l.id === currentListId)?.name ?? ''
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentListId, langId])
  const [visibleBar, setVisibleBar] = useState(true)

  useImperativeHandle(ref, () => ({
    setVisibleBar(visible) {
      setVisibleBar(visible)
    },
  }))

  const showList = () => {
    global.app_event.changeLoveListVisible(true)
  }

  const handleOpenImport = () => {
    const id = commonState.componentIds.home
    if (id) pushLocalImportScreen(id, currentListId)
  }

  useEffect(() => {
    void getListPrevSelectId().then((id) => {
      setActiveList(id)
    })
  }, [])

  return (
    <View
      style={[
        styles.bar,
        {
          opacity: visibleBar ? 1 : 0,
          backgroundColor: theme['m3-surface'],
          borderBottomColor: theme['m3-outline-variant'],
        },
      ]}
    >
      <TouchableOpacity onPress={showList} onLongPress={onScrollToTop} style={styles.listBtn} activeOpacity={0.7}>
        <Icon style={styles.currentListIcon} color={theme['m3-primary']} name="chevron-right" size={12} />
        {fetching ? <Loading color={theme['m3-primary']} style={styles.loading} /> : null}
        <Text style={styles.currentListText} numberOfLines={1} size={15} color={theme['m3-on-surface']}>
          {currentListName}
        </Text>
      </TouchableOpacity>
      <Pressable
        onPress={handleOpenImport}
        android_ripple={{ color: theme['c-primary-alpha-800'] }}
        style={[styles.importChip, { backgroundColor: theme['m3-secondary-container'] }]}
      >
        <Icon name="add-music" size={13} color={theme['m3-on-secondary-container']} />
        <Text size={12} color={theme['m3-on-secondary-container']} style={styles.importText}>
          {t('local_import_btn_short')}
        </Text>
      </Pressable>
      <TouchableOpacity style={styles.searchBtn} onPress={onShowSearchBar} activeOpacity={0.7}>
        <Icon color={theme['m3-on-surface-variant']} name="search-2" size={17} />
      </TouchableOpacity>
    </View>
  )
})


const styles = createStyle({
  bar: {
    flexDirection: 'row',
    paddingHorizontal: 10,
    height: 46,
    alignItems: 'center',
    borderBottomWidth: 0.5,
  },
  listBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    paddingRight: 8,
  },
  currentListIcon: {
    paddingLeft: 6,
    paddingRight: 8,
  },
  currentListText: {
    flex: 1,
    fontWeight: '600',
  },
  loading: {
    marginRight: 5,
  },
  importChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginRight: 6,
    overflow: 'hidden',
  },
  importText: {
    fontWeight: '600',
  },
  searchBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
})
