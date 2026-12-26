import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native'
import { Navigation } from 'react-native-navigation'

import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import CheckBox from '@/components/common/CheckBox/Checkbox'
import { Icon } from '@/components/common/Icon'
import Input from '@/components/common/Input'
import M3RadioChip from '@/components/common/M3RadioChip'
import M3Switch from '@/components/common/M3Switch'
import StatusBar from '@/components/common/StatusBar'
import Text from '@/components/common/Text'
import { COMPONENT_IDS, LIST_IDS } from '@/config/constant'
import { setComponentId } from '@/core/common'
import {
  AUTO_LOCAL_LIST_ID,
  getExistingPathSet,
  importLocalTracksToList,
  LOCAL_MUSIC_LIST_NAME,
  type LocalImportCandidate,
} from '@/core/localImport'
import { useI18n } from '@/lang'
import { useStatusbarHeight } from '@/store/common/hook'
import listState from '@/store/list/state'
import { useTheme } from '@/store/theme/hook'
import { formatPlayTime2 } from '@/utils'
import { scanAudioFilesRecursive } from '@/utils/localMediaMetadata'
import {
  checkAudioPermission,
  pickLocalAudioFiles,
  requestAudioPermission,
  scanMediaStoreAudio,
  type ScannedAudioFile,
} from '@/utils/nativeModules/localMediaScanner'
import { createStyle, toast } from '@/utils/tools'

type ImportMode = 'scan' | 'files' | 'folder'

function normalizePathKey(p: string): string {
  return p.trim().toLowerCase().replace(/\\/g, '/')
}

function fromScanned(f: ScannedAudioFile): LocalImportCandidate {
  return {
    id: f.path,
    title: f.title || f.displayName || '未知歌曲',
    artist: f.artist || '',
    album: f.album || '',
    durationMs: f.duration || 0,
    size: f.size || 0,
    path: f.path,
    folderPath: f.folderPath || '',
    folderName: f.folderName || '根目录',
    ext: (f.ext || 'mp3').toLowerCase(),
  }
}

export default memo(({ componentId, initialListId }: {
  componentId: string
  initialListId?: string
}) => {
  const t = useI18n()
  const theme = useTheme()
  const statusBarHeight = useStatusbarHeight()
  const choosePathRef = useRef<ChoosePathType>(null)

  useEffect(() => {
    setComponentId(COMPONENT_IDS.localImport, componentId)
  }, [componentId])

  const [mode, setMode] = useState<ImportMode>('scan')
  const [targetListId, setTargetListId] = useState<string>(() => {
    if (initialListId && initialListId !== LIST_IDS.TEMP && initialListId !== LIST_IDS.DOWNLOAD) {
      return initialListId
    }
    return AUTO_LOCAL_LIST_ID
  })
  const [existingKeys, setExistingKeys] = useState<Set<string>>(new Set())

  // Scan mode state
  const [hasPermission, setHasPermission] = useState<boolean | null>(null)
  const [scanning, setScanning] = useState(false)
  const [filterShort, setFilterShort] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFolder, setSelectedFolder] = useState<string>('ALL')
  const [scanResults, setScanResults] = useState<LocalImportCandidate[]>([])

  // Files mode state
  const [pickedFiles, setPickedFiles] = useState<LocalImportCandidate[]>([])

  // Folder mode state
  const [recursive, setRecursive] = useState(true)
  const [folderPath, setFolderPath] = useState('')
  const [folderResults, setFolderResults] = useState<LocalImportCandidate[]>([])
  const [folderScanning, setFolderScanning] = useState(false)

  // Selection & importing state
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set())
  const [importing, setImporting] = useState(false)

  const targetLists = useMemo(() => {
    const items: Array<{ id: string, label: string }> = [
      { id: AUTO_LOCAL_LIST_ID, label: `${LOCAL_MUSIC_LIST_NAME}（自动）` },
    ]
    const rest: Array<{ id: string, label: string }> = []
    for (const l of listState.allList) {
      if (l.id === LIST_IDS.TEMP || l.id === LIST_IDS.DOWNLOAD) continue
      const entry = { id: l.id, label: l.name }
      if (initialListId && l.id === initialListId) {
        items.push(entry)
      } else {
        rest.push(entry)
      }
    }
    return [...items, ...rest]
  }, [initialListId])

  const targetListLabel = useMemo(() => {
    return targetLists.find(l => l.id === targetListId)?.label ?? LOCAL_MUSIC_LIST_NAME
  }, [targetLists, targetListId])

  const refreshExisting = useCallback(async(listId: string) => {
    const keys = await getExistingPathSet(listId)
    setExistingKeys(keys)
  }, [])

  useEffect(() => {
    void refreshExisting(targetListId)
  }, [targetListId, refreshExisting])

  const runMediaScan = useCallback(async(minDurMs: number) => {
    setScanning(true)
    try {
      const files = await scanMediaStoreAudio(minDurMs)
      setScanResults(files.map(fromScanned))
      setSelectedFolder('ALL')
    } catch (err: any) {
      toast(`${t('local_import_scan_failed')}：${String(err?.message ?? err)}`, 'long')
    } finally {
      setScanning(false)
    }
  }, [t])

  const ensurePermAndScan = useCallback(async() => {
    const ok = await checkAudioPermission()
    setHasPermission(ok)
    if (ok) {
      await runMediaScan(filterShort ? 30000 : 0)
    }
  }, [filterShort, runMediaScan])

  useEffect(() => {
    void ensurePermAndScan()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleRequestPermission = useCallback(async() => {
    const ok = await requestAudioPermission()
    setHasPermission(ok)
    if (ok) {
      await runMediaScan(filterShort ? 30000 : 0)
    } else {
      toast(t('local_import_permission_denied'), 'long')
    }
  }, [filterShort, runMediaScan, t])

  const handleToggleFilterShort = useCallback((next: boolean) => {
    setFilterShort(next)
    if (hasPermission) {
      void runMediaScan(next ? 30000 : 0)
    }
  }, [hasPermission, runMediaScan])

  const folders = useMemo(() => {
    const counts = new Map<string, { name: string, count: number }>()
    for (const item of scanResults) {
      const key = item.folderPath || 'ROOT'
      const prev = counts.get(key)
      if (prev) prev.count++
      else counts.set(key, { name: item.folderName || '根目录', count: 1 })
    }
    return Array.from(counts.entries())
      .map(([path, v]) => ({ path, name: v.name, count: v.count }))
      .sort((a, b) => b.count - a.count)
  }, [scanResults])

  const filteredScanResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return scanResults.filter(item => {
      if (selectedFolder !== 'ALL' && (item.folderPath || 'ROOT') !== selectedFolder) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.artist.toLowerCase().includes(q) ||
        item.album.toLowerCase().includes(q) ||
        item.folderName.toLowerCase().includes(q)
      )
    })
  }, [scanResults, selectedFolder, searchQuery])

  const activeItems = useMemo(() => {
    switch (mode) {
      case 'files': return pickedFiles
      case 'folder': return folderResults
      case 'scan':
      default: return filteredScanResults
    }
  }, [mode, pickedFiles, folderResults, filteredScanResults])

  const activeSelectedItems = useMemo(() => {
    return activeItems.filter(item => selectedPaths.has(item.path))
  }, [activeItems, selectedPaths])

  const toggleSelectItem = useCallback((path: string) => {
    setSelectedPaths(prev => {
      const next = new Set(prev)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }, [])

  const handleSelectAll = useCallback(() => {
    setSelectedPaths(prev => {
      const next = new Set(prev)
      for (const item of activeItems) {
        if (!existingKeys.has(normalizePathKey(item.path))) {
          next.add(item.path)
        }
      }
      return next
    })
  }, [activeItems, existingKeys])

  const handleClearSelection = useCallback(() => {
    setSelectedPaths(new Set())
  }, [])

  const handlePickFiles = useCallback(async() => {
    try {
      const files = await pickLocalAudioFiles()
      if (!files.length) return
      const mapped = files.map(fromScanned)
      setPickedFiles(prev => {
        const seen = new Set(prev.map(i => normalizePathKey(i.path)))
        const merged = [...prev]
        for (const item of mapped) {
          const k = normalizePathKey(item.path)
          if (!seen.has(k)) {
            seen.add(k)
            merged.push(item)
          }
        }
        return merged
      })
      setSelectedPaths(prev => {
        const next = new Set(prev)
        for (const item of mapped) next.add(item.path)
        return next
      })
      toast(`已选择 ${mapped.length} 个音频文件`)
    } catch (err: any) {
      toast(`选择文件失败：${String(err?.message ?? err)}`, 'long')
    }
  }, [])

  const scanPickedFolder = useCallback(async(dir: string, isRec: boolean) => {
    if (!dir) return
    setFolderPath(dir)
    setFolderScanning(true)
    try {
      const files = await scanAudioFilesRecursive(dir, isRec, 6)
      const mapped: LocalImportCandidate[] = files.map(f => ({
        id: f.path,
        title: f.name.replace(/\.[^.]+$/, ''),
        artist: '',
        album: '',
        durationMs: 0,
        size: f.size,
        path: f.path,
        folderPath: f.folderPath,
        folderName: f.folderName,
        ext: f.ext,
      }))
      setFolderResults(mapped)
      setSelectedPaths(new Set(mapped.map(m => m.path)))
      toast(mapped.length ? `扫描到 ${mapped.length} 首音频` : '该目录未找到支持的音频文件')
    } catch (err: any) {
      toast(`扫描目录失败：${String(err?.message ?? err)}`, 'long')
    } finally {
      setFolderScanning(false)
    }
  }, [])

  const handleOpenFolderPicker = useCallback(() => {
    choosePathRef.current?.show({
      title: t('local_import_pick_folder'),
      dirOnly: true,
      isPersist: true,
    })
  }, [t])

  const handleToggleRecursive = useCallback((next: boolean) => {
    setRecursive(next)
    if (folderPath) {
      void scanPickedFolder(folderPath, next)
    }
  }, [folderPath, scanPickedFolder])

  const handleImport = useCallback(async() => {
    if (!activeSelectedItems.length || importing) return
    setImporting(true)
    try {
      const res = await importLocalTracksToList(targetListId, activeSelectedItems)
      if (targetListId === AUTO_LOCAL_LIST_ID) {
        setTargetListId(res.listId)
      }
      await refreshExisting(res.listId)
      setSelectedPaths(new Set())
      if (res.skipped > 0) {
        toast(`已导入 ${res.added} 首到「${res.listName}」，跳过 ${res.skipped} 首重复`, 'long')
      } else {
        toast(`已成功导入 ${res.added} 首到「${res.listName}」`, 'long')
      }
    } catch (err: any) {
      toast(`导入失败：${String(err?.message ?? err)}`, 'long')
    } finally {
      setImporting(false)
    }
  }, [activeSelectedItems, importing, targetListId, refreshExisting])

  const renderTrackItem = useCallback(({ item }: { item: LocalImportCandidate }) => {
    const isImported = existingKeys.has(normalizePathKey(item.path))
    const checked = selectedPaths.has(item.path)
    const durText = item.durationMs > 0 ? formatPlayTime2(item.durationMs / 1000) : ''
    const subtitle = [item.artist || '未知歌手', item.folderName, durText].filter(Boolean).join(' · ')
    return (
      <Pressable
        onPress={() => { toggleSelectItem(item.path) }}
        android_ripple={{ color: theme['c-primary-alpha-800'] }}
        style={[
          styles.trackRow,
          {
            backgroundColor: checked ? theme['m3-secondary-container'] : theme['m3-surface-container-low'],
            borderColor: checked ? theme['m3-primary'] : theme['m3-outline-variant'],
          },
        ]}
      >
        <View style={styles.trackInfo}>
          <View style={styles.trackTitleRow}>
            <Text size={14.5} color={theme['m3-on-surface']} style={styles.trackTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <View style={[styles.extBadge, { backgroundColor: theme['m3-surface-container-highest'] }]}>
              <Text size={9.5} color={theme['m3-on-surface-variant']} style={styles.extText}>
                {item.ext.toUpperCase()}
              </Text>
            </View>
            {isImported ? (
              <View style={[styles.importedBadge, { backgroundColor: theme['m3-primary-container'] }]}>
                <Text size={9.5} color={theme['m3-on-primary-container']} style={styles.extText}>
                  已导入
                </Text>
              </View>
            ) : null}
          </View>
          <Text size={12} color={theme['m3-on-surface-variant']} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        <CheckBox
          status={checked ? 'checked' : 'unchecked'}
          onPress={() => { toggleSelectItem(item.path) }}
          tintColors={{ true: theme['m3-primary'], false: theme['m3-outline'] }}
        />
      </Pressable>
    )
  }, [existingKeys, selectedPaths, theme, toggleSelectItem])

  return (
    <View style={[styles.screen, { backgroundColor: theme['m3-surface'] }]}>
      <StatusBar />

      {/* Top App Bar */}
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
        <TouchableOpacity style={styles.iconBtn} onPress={() => { void Navigation.pop(componentId) }} hitSlop={6}>
          <Icon name="chevron-left" size={18} color={theme['m3-on-surface']} />
        </TouchableOpacity>
        <Text size={19} color={theme['m3-on-surface']} style={styles.topTitle} numberOfLines={1}>
          {t('local_import_title')}
        </Text>
        {mode === 'scan' ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => { void ensurePermAndScan() }}
            hitSlop={6}
          >
            <Icon name="available_updates" size={18} color={theme['m3-on-surface-variant']} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Target Playlist Selector */}
      <View style={styles.targetSection}>
        <Text size={12} color={theme['m3-on-surface-variant']} style={styles.sectionLabel}>
          {t('local_import_target_list')}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
          {targetLists.map(item => (
            <M3RadioChip
              key={item.id}
              label={item.label}
              selected={targetListId === item.id}
              onPress={() => { setTargetListId(item.id) }}
              marginBottom={0}
              marginRight={8}
            />
          ))}
        </ScrollView>
      </View>

      {/* Mode Switcher */}
      <View style={[styles.segmentedWrap, { backgroundColor: theme['m3-surface-container'] }]}>
        {([
          { id: 'scan', label: t('local_import_mode_scan') },
          { id: 'files', label: t('local_import_mode_files') },
          { id: 'folder', label: t('local_import_mode_folder') },
        ] as const).map(tab => {
          const active = mode === tab.id
          return (
            <Pressable
              key={tab.id}
              onPress={() => { setMode(tab.id) }}
              style={[
                styles.segmentBtn,
                active && { backgroundColor: theme['m3-secondary-container'] },
              ]}
            >
              <Text
                size={13}
                color={active ? theme['m3-on-secondary-container'] : theme['m3-on-surface-variant']}
                style={active ? styles.segmentLabelActive : undefined}
              >
                {tab.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {/* Mode Body */}
      <View style={styles.body}>
        {mode === 'scan' ? (
          hasPermission === false ? (
            <View style={[styles.emptyCard, { backgroundColor: theme['m3-surface-container-low'], borderColor: theme['m3-outline-variant'] }]}>
              <Icon name="sd-card" size={34} color={theme['m3-primary']} />
              <Text size={16} color={theme['m3-on-surface']} style={styles.emptyTitle}>
                {t('local_import_need_permission')}
              </Text>
              <Text size={13} color={theme['m3-on-surface-variant']} style={styles.emptyDesc}>
                {t('local_import_need_permission_desc')}
              </Text>
              <Pressable
                onPress={() => { void handleRequestPermission() }}
                style={[styles.filledBtn, { backgroundColor: theme['m3-primary'] }]}
              >
                <Text size={14} color={theme['m3-on-primary']} style={styles.btnText}>
                  {t('local_import_grant_btn')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={[styles.controlCard, { backgroundColor: theme['m3-surface-container-low'], borderColor: theme['m3-outline-variant'] }]}>
                <View style={[styles.searchBox, { backgroundColor: theme['m3-surface-container-highest'] }]}>
                  <Icon name="search-2" size={16} color={theme['m3-on-surface-variant']} />
                  <Input
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder={t('local_import_search_placeholder')}
                    clearBtn={searchQuery.length > 0}
                    style={styles.searchInput}
                  />
                </View>
                <View style={styles.switchRow}>
                  <Text size={13} color={theme['m3-on-surface']}>{t('local_import_filter_short')}</Text>
                  <M3Switch value={filterShort} onValueChange={handleToggleFilterShort} />
                </View>
              </View>

              {folders.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.folderScroll} contentContainerStyle={styles.chipScroll}>
                  <M3RadioChip
                    label={`全部 (${scanResults.length})`}
                    selected={selectedFolder === 'ALL'}
                    onPress={() => { setSelectedFolder('ALL') }}
                    marginBottom={0}
                    marginRight={8}
                    size={0.92}
                  />
                  {folders.map(f => (
                    <M3RadioChip
                      key={f.path}
                      label={`${f.name} (${f.count})`}
                      selected={selectedFolder === f.path}
                      onPress={() => { setSelectedFolder(f.path) }}
                      marginBottom={0}
                      marginRight={8}
                      size={0.92}
                    />
                  ))}
                </ScrollView>
              ) : null}

              <SelectionToolbar
                total={filteredScanResults.length}
                selectedCount={activeSelectedItems.length}
                onSelectAll={handleSelectAll}
                onClear={handleClearSelection}
              />

              {scanning ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="large" color={theme['m3-primary']} />
                  <Text size={13} color={theme['m3-on-surface-variant']} style={{ marginTop: 10 }}>
                    正在扫描手机音乐库…
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={filteredScanResults}
                  keyExtractor={item => item.path}
                  renderItem={renderTrackItem}
                  contentContainerStyle={styles.listContent}
                  ListEmptyComponent={
                    <Text size={13.5} color={theme['m3-on-surface-variant']} style={styles.emptyListText}>
                      未找到符合条件的本地音频文件
                    </Text>
                  }
                />
              )}
            </>
          )
        ) : null}

        {mode === 'files' ? (
          <>
            <View style={[styles.controlCard, { backgroundColor: theme['m3-surface-container-low'], borderColor: theme['m3-outline-variant'] }]}>
              <Text size={13} color={theme['m3-on-surface-variant']} style={{ marginBottom: 10 }}>
                {t('local_import_files_desc')}
              </Text>
              <Pressable
                onPress={() => { void handlePickFiles() }}
                style={[styles.filledBtn, { backgroundColor: theme['m3-primary'], alignSelf: 'flex-start' }]}
              >
                <Icon name="add-music" size={16} color={theme['m3-on-primary']} style={{ marginRight: 6 }} />
                <Text size={14} color={theme['m3-on-primary']} style={styles.btnText}>
                  {t('local_import_pick_files_btn')}
                </Text>
              </Pressable>
            </View>
            {pickedFiles.length > 0 ? (
              <SelectionToolbar
                total={pickedFiles.length}
                selectedCount={activeSelectedItems.length}
                onSelectAll={handleSelectAll}
                onClear={handleClearSelection}
              />
            ) : null}
            <FlatList
              data={pickedFiles}
              keyExtractor={item => item.path}
              renderItem={renderTrackItem}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <Text size={13.5} color={theme['m3-on-surface-variant']} style={styles.emptyListText}>
                  点击上方按钮多选 MP3 / FLAC / WAV / M4A / OGG 等音频文件
                </Text>
              }
            />
          </>
        ) : null}

        {mode === 'folder' ? (
          <>
            <View style={[styles.controlCard, { backgroundColor: theme['m3-surface-container-low'], borderColor: theme['m3-outline-variant'] }]}>
              <View style={styles.switchRow}>
                <Text size={13.5} color={theme['m3-on-surface']}>{t('local_import_recursive')}</Text>
                <M3Switch value={recursive} onValueChange={handleToggleRecursive} />
              </View>
              <View style={styles.folderBtnRow}>
                <Pressable
                  onPress={handleOpenFolderPicker}
                  style={[styles.filledBtn, { backgroundColor: theme['m3-primary'] }]}
                >
                  <Icon name="add_folder" size={16} color={theme['m3-on-primary']} style={{ marginRight: 6 }} />
                  <Text size={14} color={theme['m3-on-primary']} style={styles.btnText}>
                    {t('local_import_pick_folder_btn')}
                  </Text>
                </Pressable>
              </View>
              {folderPath ? (
                <Text size={11.5} color={theme['m3-on-surface-variant']} numberOfLines={2} style={{ marginTop: 8 }}>
                  当前目录：{folderPath}
                </Text>
              ) : null}
            </View>
            {folderResults.length > 0 ? (
              <SelectionToolbar
                total={folderResults.length}
                selectedCount={activeSelectedItems.length}
                onSelectAll={handleSelectAll}
                onClear={handleClearSelection}
              />
            ) : null}
            {folderScanning ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator size="large" color={theme['m3-primary']} />
                <Text size={13} color={theme['m3-on-surface-variant']} style={{ marginTop: 10 }}>
                  正在扫描文件夹…
                </Text>
              </View>
            ) : (
              <FlatList
                data={folderResults}
                keyExtractor={item => item.path}
                renderItem={renderTrackItem}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                  <Text size={13.5} color={theme['m3-on-surface-variant']} style={styles.emptyListText}>
                    请选择包含音乐文件的文件夹，开启递归可自动扫描所有子目录
                  </Text>
                }
              />
            )}
          </>
        ) : null}
      </View>

      {/* Bottom Floating Import Bar */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: theme['m3-surface-container-high'],
            borderTopColor: theme['m3-outline-variant'],
          },
        ]}
      >
        <View style={styles.bottomInfo}>
          <Text size={14} color={theme['m3-on-surface']} style={{ fontWeight: '600' }}>
            已选 {activeSelectedItems.length} 首
          </Text>
          <Text size={11.5} color={theme['m3-on-surface-variant']} numberOfLines={1}>
            目标：{targetListLabel}
          </Text>
        </View>
        <Pressable
          disabled={!activeSelectedItems.length || importing}
          onPress={() => { void handleImport() }}
          style={[
            styles.importBtn,
            {
              backgroundColor: activeSelectedItems.length ? theme['m3-primary'] : theme['m3-surface-container-highest'],
              opacity: importing ? 0.7 : 1,
            },
          ]}
        >
          {importing ? (
            <ActivityIndicator size="small" color={theme['m3-on-primary']} />
          ) : (
            <Text
              size={14}
              color={activeSelectedItems.length ? theme['m3-on-primary'] : theme['m3-on-surface-variant']}
              style={styles.btnText}
            >
              {t('local_import_confirm_btn')}
            </Text>
          )}
        </Pressable>
      </View>

      <ChoosePath
        ref={choosePathRef}
        onConfirm={path => { void scanPickedFolder(path, recursive) }}
      />
    </View>
  )
})

const SelectionToolbar = memo(({ total, selectedCount, onSelectAll, onClear }: {
  total: number
  selectedCount: number
  onSelectAll: () => void
  onClear: () => void
}) => {
  const theme = useTheme()
  return (
    <View style={styles.toolbar}>
      <Text size={12.5} color={theme['m3-on-surface-variant']}>
        共 {total} 首 · 已选 {selectedCount}
      </Text>
      <View style={styles.toolbarBtns}>
        <TouchableOpacity onPress={onSelectAll} style={styles.toolbarBtn}>
          <Text size={12.5} color={theme['m3-primary']} style={{ fontWeight: '600' }}>全选未导入</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onClear} style={styles.toolbarBtn}>
          <Text size={12.5} color={theme['m3-on-surface-variant']}>清空</Text>
        </TouchableOpacity>
      </View>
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
  targetSection: {
    flexShrink: 0,
    paddingTop: 10,
    paddingBottom: 6,
  },
  sectionLabel: {
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  chipScroll: {
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  segmentedWrap: {
    flexDirection: 'row',
    marginHorizontal: 14,
    marginTop: 8,
    marginBottom: 10,
    padding: 4,
    borderRadius: 999,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabelActive: {
    fontWeight: '700',
  },
  body: {
    flex: 1,
    paddingHorizontal: 14,
  },
  controlCard: {
    flexShrink: 0,
    borderRadius: 16,
    borderWidth: 0.75,
    padding: 12,
    marginBottom: 10,
  },
  searchBox: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    paddingHorizontal: 14,
  },
  searchInput: {
    backgroundColor: 'transparent',
    height: 42,
    paddingLeft: 8,
    paddingRight: 4,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  folderScroll: {
    flexGrow: 0,
    flexShrink: 0,
    minHeight: 38,
    maxHeight: 42,
    marginBottom: 8,
    marginHorizontal: -14,
  },
  folderBtnRow: {
    flexDirection: 'row',
    marginTop: 10,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  toolbarBtns: {
    flexDirection: 'row',
    gap: 14,
  },
  toolbarBtn: {
    paddingVertical: 2,
  },
  listContent: {
    paddingBottom: 20,
    gap: 8,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 0.75,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  trackInfo: {
    flex: 1,
    paddingRight: 10,
  },
  trackTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  trackTitle: {
    flexShrink: 1,
    fontWeight: '500',
  },
  extBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  importedBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  extText: {
    fontWeight: '700',
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 0.75,
    padding: 24,
    marginTop: 12,
    alignItems: 'center',
    gap: 10,
  },
  emptyTitle: {
    fontWeight: '600',
  },
  emptyDesc: {
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyListText: {
    textAlign: 'center',
    marginTop: 48,
    paddingHorizontal: 24,
    lineHeight: 20,
  },
  filledBtn: {
    flexDirection: 'row',
    height: 42,
    paddingHorizontal: 20,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontWeight: '600',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 0.75,
  },
  bottomInfo: {
    flex: 1,
    paddingRight: 12,
  },
  importBtn: {
    height: 44,
    minWidth: 120,
    paddingHorizontal: 22,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
