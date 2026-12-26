import { addListMusics, createUserList, getListMusics, setFetchingListStatus, updateListMusics } from '@/core/list'
import listState from '@/store/list/state'
import settingState from '@/store/setting/state'
import { formatPlayTime2 } from '@/utils'
import { readMetadata } from '@/utils/localMediaMetadata'
import { log } from '@/utils/log'
import BackgroundTimer from 'react-native-background-timer'

export const LOCAL_MUSIC_LIST_NAME = '本地音乐'
export const AUTO_LOCAL_LIST_ID = '__auto_local_music__'

export interface LocalImportCandidate {
  id: string
  title: string
  artist: string
  album: string
  durationMs: number
  size: number
  path: string
  folderPath: string
  folderName: string
  ext: string
}

function normalizePathKey(p: string): string {
  return p.trim().toLowerCase().replace(/\\/g, '/')
}

export function buildCandidateMusicInfo(item: LocalImportCandidate): LX.Music.MusicInfoLocal {
  const interval = item.durationMs > 0 ? formatPlayTime2(item.durationMs / 1000) : null
  const cleanTitle = item.title.trim() || item.path.split(/\/|\\/).at(-1)?.replace(/\.[^.]+$/, '') || '未知歌曲'
  return {
    id: item.path,
    name: cleanTitle,
    singer: item.artist.trim(),
    source: 'local',
    interval,
    meta: {
      albumName: item.album.trim(),
      filePath: item.path,
      songId: item.path,
      picUrl: '',
      ext: item.ext || 'mp3',
    },
  }
}

export async function ensureLocalMusicList(): Promise<LX.List.MyListInfo> {
  const existing = listState.userList.find(l => l.name === LOCAL_MUSIC_LIST_NAME)
  if (existing) return existing
  const id = `userlist_${Date.now()}_${Math.floor(Math.random() * 10000)}`
  const newList: LX.List.UserListInfo = {
    id,
    name: LOCAL_MUSIC_LIST_NAME,
    locationUpdateTime: null,
  }
  await createUserList(0, [newList])
  return newList
}

export async function getExistingPathSet(listId: string): Promise<Set<string>> {
  if (!listId || listId === AUTO_LOCAL_LIST_ID) {
    const existing = listState.userList.find(l => l.name === LOCAL_MUSIC_LIST_NAME)
    if (!existing) return new Set()
    listId = existing.id
  }
  const musics = await getListMusics(listId)
  const set = new Set<string>()
  for (const m of musics) {
    set.add(normalizePathKey(m.id))
    if (m.source === 'local' && m.meta?.filePath) {
      set.add(normalizePathKey(m.meta.filePath))
    }
  }
  return set
}

export async function importLocalTracksToList(
  targetListId: string,
  items: LocalImportCandidate[],
): Promise<{ added: number, skipped: number, listId: string, listName: string }> {
  let finalListId = targetListId
  let finalListName = ''

  if (targetListId === AUTO_LOCAL_LIST_ID) {
    const localList = await ensureLocalMusicList()
    finalListId = localList.id
    finalListName = localList.name
  } else {
    const found = listState.allList.find(l => l.id === targetListId)
    if (found) {
      finalListName = found.name
    } else {
      const localList = await ensureLocalMusicList()
      finalListId = localList.id
      finalListName = localList.name
    }
  }

  const existingKeys = await getExistingPathSet(finalListId)
  const toAdd: LocalImportCandidate[] = []
  let skipped = 0

  for (const item of items) {
    const key = normalizePathKey(item.path)
    if (!key || existingKeys.has(key)) {
      skipped++
      continue
    }
    existingKeys.add(key)
    toAdd.push(item)
  }

  if (!toAdd.length) {
    return { added: 0, skipped, listId: finalListId, listName: finalListName }
  }

  setFetchingListStatus(finalListId, true)
  try {
    const musicInfos = toAdd.map(buildCandidateMusicInfo)
    await addListMusics(finalListId, musicInfos, settingState.setting['list.addMusicLocationType'])

    const needEnrich = toAdd.filter(item =>
      item.path.startsWith('/') && (item.durationMs <= 0 || !item.artist || !item.album),
    )
    if (needEnrich.length) {
      BackgroundTimer.setTimeout(() => {
        void enrichLocalMetadata(finalListId, needEnrich)
      }, 200)
    }
  } finally {
    setFetchingListStatus(finalListId, false)
  }

  return { added: toAdd.length, skipped, listId: finalListId, listName: finalListName }
}

async function enrichLocalMetadata(listId: string, items: LocalImportCandidate[]) {
  const batchSize = 5
  const updates: Array<{ id: string, musicInfo: LX.Music.MusicInfoLocal }> = []
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize)
    const results = await Promise.all(slice.map(async item => {
      try {
        const meta = await readMetadata(item.path)
        return { item, meta }
      } catch {
        return { item, meta: null }
      }
    }))
    for (const { item, meta } of results) {
      if (!meta) continue
      updates.push({
        id: listId,
        musicInfo: {
          id: item.path,
          name: meta.name || item.title,
          singer: meta.singer || item.artist,
          source: 'local',
          interval: meta.interval > 0 ? formatPlayTime2(meta.interval) : (item.durationMs > 0 ? formatPlayTime2(item.durationMs / 1000) : null),
          meta: {
            albumName: meta.albumName || item.album,
            filePath: item.path,
            songId: item.path,
            picUrl: '',
            ext: meta.ext || item.ext,
          },
        },
      })
    }
    if (updates.length >= 10) {
      try {
        await updateListMusics(updates.splice(0, updates.length))
      } catch (err: any) {
        log.warn('enrichLocalMetadata batch failed: ' + String(err?.message ?? err))
      }
    }
  }
  if (updates.length) {
    try {
      await updateListMusics(updates)
    } catch (err: any) {
      log.warn('enrichLocalMetadata final failed: ' + String(err?.message ?? err))
    }
  }
}
