import { STORAGE_KEYS } from '@/constants/theme.constants'
import { MAX_FILE_SIZE_BYTES } from '@/lib/subtitles/parseSubtitleFile'
import {
  getAllSubtitleFiles,
  restoreSubtitleFiles,
  MAX_STORED_FILES,
  type StoredSubtitleFile,
} from './subtitleContentStore'
import { translate, type MessageKey } from '@/lib/i18n/runtime'

export const BACKUP_FORMAT = 'ydc-backup'
export const BACKUP_VERSION = 1
/** 30 subtitle files at the 2 MB cap plus settings, with headroom */
export const MAX_BACKUP_BYTES = 64 * 1024 * 1024

const MAX_KEY_LENGTH = 1000
const ALLOWED_LOCAL_KEYS: ReadonlySet<string> = new Set(Object.values(STORAGE_KEYS))

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: typeof BACKUP_VERSION
  createdAt: number
  /** Raw localStorage strings, restored as-is (readers already tolerate bad data) */
  local: Record<string, string>
  subtitles: StoredSubtitleFile[]
}

/** Carries a message key: the text is translated when the error is created, and again by whoever shows it later */
export class BackupError extends Error {
  readonly key: MessageKey

  constructor(key: MessageKey) {
    super(translate(key))
    this.name = 'BackupError'
    this.key = key
  }
}

export function backupFileName(): string {
  return `dual-subtitles-backup_${new Date().toISOString().slice(0, 10)}.json`
}

export async function createBackup(): Promise<BackupFile> {
  const local: Record<string, string> = {}
  for (const key of ALLOWED_LOCAL_KEYS) {
    const value = window.localStorage.getItem(key)
    if (value !== null) local[key] = value
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: Date.now(),
    local,
    subtitles: await getAllSubtitleFiles(),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseSubtitleEntry(entry: unknown): StoredSubtitleFile {
  if (
    !isRecord(entry) ||
    typeof entry.key !== 'string' ||
    entry.key.length === 0 ||
    entry.key.length > MAX_KEY_LENGTH ||
    typeof entry.content !== 'string' ||
    entry.content.length > MAX_FILE_SIZE_BYTES ||
    typeof entry.savedAt !== 'number' ||
    !Number.isFinite(entry.savedAt)
  ) {
    throw new BackupError('settings.backup.error.invalidSubtitle')
  }
  return { key: entry.key, content: entry.content, savedAt: entry.savedAt }
}

/** Validates everything before anything is written: the file is untrusted input */
export function parseBackup(text: string): BackupFile {
  if (text.length > MAX_BACKUP_BYTES) throw new BackupError('settings.backup.error.tooLarge')

  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('settings.backup.error.notJson')
  }

  if (!isRecord(data) || data.format !== BACKUP_FORMAT) {
    throw new BackupError('settings.backup.error.notBackup')
  }
  if (data.version !== BACKUP_VERSION) {
    throw new BackupError('settings.backup.error.unsupportedVersion')
  }
  if (!isRecord(data.local) || !Array.isArray(data.subtitles) || typeof data.createdAt !== 'number') {
    throw new BackupError('settings.backup.error.invalidStructure')
  }
  if (data.subtitles.length > MAX_STORED_FILES) {
    throw new BackupError('settings.backup.error.tooManySubtitles')
  }

  // Only allow-listed keys are copied; anything else (including "__proto__") is dropped
  const local: Record<string, string> = {}
  for (const [key, value] of Object.entries(data.local)) {
    if (!ALLOWED_LOCAL_KEYS.has(key)) continue
    if (typeof value !== 'string') throw new BackupError('settings.backup.error.invalidSetting')
    local[key] = value
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: data.createdAt,
    local,
    subtitles: data.subtitles.map(parseSubtitleEntry),
  }
}

function writeLocalWithRollback(local: Record<string, string>): void {
  const previous = new Map<string, string | null>()
  try {
    for (const [key, value] of Object.entries(local)) {
      previous.set(key, window.localStorage.getItem(key))
      window.localStorage.setItem(key, value)
    }
  } catch {
    for (const [key, value] of previous) {
      if (value === null) window.localStorage.removeItem(key)
      else window.localStorage.setItem(key, value)
    }
    throw new BackupError('settings.backup.error.quotaFull')
  }
}

export async function applyBackup(backup: BackupFile): Promise<void> {
  writeLocalWithRollback(backup.local)
  try {
    await restoreSubtitleFiles(backup.subtitles)
  } catch {
    throw new BackupError('settings.backup.error.partialRestore')
  }
}
