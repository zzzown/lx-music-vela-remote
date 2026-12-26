import { temporaryDirectoryPath, readDir, unlink, extname } from '@/utils/fs'
import { readPic as _readPic } from 'react-native-local-media-metadata'
export {
  type MusicMetadata,
  type MusicMetadataFull,
  readMetadata,
  writeMetadata,
  writePic,
  readLyric,
  writeLyric,
} from 'react-native-local-media-metadata'

let cleared = false
const picCachePath = temporaryDirectoryPath + '/local-media-metadata'

const SUPPORTED_AUDIO_EXTS = new Set([
  'mp3',
  'flac',
  'wav',
  'm4a',
  'aac',
  'ogg',
  'opus',
  'ape',
  'wma',
  'alac',
])

function isAudioEntry(file: { name?: string, mimeType?: string }): boolean {
  if (file.mimeType?.startsWith('audio/')) return true
  const ext = extname(file.name ?? '').toLowerCase()
  return SUPPORTED_AUDIO_EXTS.has(ext)
}

export const scanAudioFiles = async(dirPath: string) => {
  const files = await readDir(dirPath)
  return files.filter(file => !file.isDirectory && isAudioEntry(file))
}

export const scanAudioFilesRecursive = async(
  dirPath: string,
  recursive: boolean,
  maxDepth = 5,
) => {
  const results: Array<{
    name: string
    path: string
    size: number
    mimeType?: string
    folderPath: string
    folderName: string
    ext: string
  }> = []
  const visited = new Set<string>()

  const walk = async(currentDir: string, depth: number) => {
    if (depth > maxDepth || visited.has(currentDir)) return
    visited.add(currentDir)
    let entries: Awaited<ReturnType<typeof readDir>> = []
    try {
      entries = await readDir(currentDir)
    } catch {
      return
    }
    const folderName = currentDir.split('/').filter(Boolean).at(-1) || '根目录'
    for (const entry of entries) {
      if (entry.isDirectory) {
        if (recursive && depth < maxDepth && !entry.name?.startsWith('.')) {
          await walk(entry.path, depth + 1)
        }
        continue
      }
      if (!isAudioEntry(entry)) continue
      const ext = extname(entry.name ?? '').toLowerCase() || 'mp3'
      results.push({
        name: entry.name,
        path: entry.path,
        size: Number(entry.size ?? 0),
        mimeType: entry.mimeType,
        folderPath: currentDir,
        folderName,
        ext,
      })
    }
  }

  await walk(dirPath, 0)
  return results
}

const clearPicCache = async() => {
  await unlink(picCachePath)
  cleared = true
}

export const readPic = async(dirPath: string): Promise<string> => {
  if (!cleared) await clearPicCache()
  return _readPic(dirPath, picCachePath)
}
