import { STORAGE_KEYS } from '@/constants/theme.constants'
import type { GlossaryEntry } from '@/types/glossary.types'

/**
 * Safety ceiling, not a rotation: a vocabulary is the learner's own work, so it is never trimmed behind their back.
 * Reaching it refuses the new word (and says so, see GLOSSARY_WRITE_FAILED_EVENT) instead of deleting an old one.
 * The browser's storage quota normally comes first; this only keeps one runaway list from using all of it.
 */
export const MAX_GLOSSARY_ENTRIES = 3000

export const MAX_NOTE_LENGTH = 500

/** Fired on window after every change, so views that hold their own copy of the list (word highlighting) can refresh */
export const GLOSSARY_CHANGED_EVENT = 'ydc:glossary-changed'

/** Fired on window when a change could not be saved; `detail.reason` is a `GlossaryWriteFailure`. The learner is told by StorageErrorToast. */
export const GLOSSARY_WRITE_FAILED_EVENT = 'ydc:glossary-write-failed'

/**
 * Where unreadable vocabulary data is kept before the next save would replace it. Deliberately not in STORAGE_KEYS
 * (same reasoning as the lookup cache): backup copies only registered keys, and damaged data must not travel into a
 * backup. It can still be read from the browser's developer tools.
 */
export const GLOSSARY_CORRUPT_KEY = `${STORAGE_KEYS.GLOSSARY}:corrupt`

/** `full`: the safety ceiling was reached. `storage`: the browser refused the write (quota full, or storage blocked). */
export type GlossaryWriteFailure = 'full' | 'storage'

export type GlossaryWriteResult = { ok: true } | { ok: false; reason: GlossaryWriteFailure }

type GlossaryMap = Record<string, GlossaryEntry>

export function makeGlossaryEntryId(word: string, languageCode: string): string {
  return `${languageCode}::${word.trim().toLowerCase()}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Only what every screen needs to not crash. The optional fields (review, context, note, ...) are normalised by
 * the code that shows them, so an entry with a damaged optional field is still kept.
 */
function isUsableEntry(value: unknown): value is GlossaryEntry {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id !== '' &&
    value.id !== '__proto__' &&
    typeof value.word === 'string' &&
    typeof value.languageCode === 'string'
  )
}

/** Keeps the first unreadable copy only: later reads of the same damage must not pile up copies */
function parkUnreadable(raw: string): void {
  try {
    if (window.localStorage.getItem(GLOSSARY_CORRUPT_KEY) === null) {
      window.localStorage.setItem(GLOSSARY_CORRUPT_KEY, raw)
    }
  } catch {
    // Storage is full or blocked: there is no room to keep a copy either
  }
}

function readGlossaryMap(): GlossaryMap {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(STORAGE_KEYS.GLOSSARY)
  } catch {
    return {}
  }
  if (raw === null) return {}

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    parkUnreadable(raw)
    return {}
  }
  if (!isRecord(parsed)) {
    parkUnreadable(raw)
    return {}
  }

  const map: GlossaryMap = {}
  let droppedAny = false
  for (const value of Object.values(parsed)) {
    if (!isUsableEntry(value)) {
      droppedAny = true
      continue
    }
    // An older entry may lack the date: 0 sorts it last instead of breaking the order
    map[value.id] = Number.isFinite(value.addedAt) ? value : { ...value, addedAt: 0 }
  }
  if (droppedAny) parkUnreadable(raw)
  return map
}

function reportFailure(reason: GlossaryWriteFailure): GlossaryWriteResult {
  window.dispatchEvent(new CustomEvent(GLOSSARY_WRITE_FAILED_EVENT, { detail: { reason } }))
  return { ok: false, reason }
}

function writeGlossaryMap(map: GlossaryMap): GlossaryWriteResult {
  if (Object.keys(map).length > MAX_GLOSSARY_ENTRIES) return reportFailure('full')
  try {
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, JSON.stringify(map))
  } catch {
    return reportFailure('storage')
  }
  window.dispatchEvent(new Event(GLOSSARY_CHANGED_EVENT))
  return { ok: true }
}

export function getGlossaryEntries(): GlossaryEntry[] {
  return Object.values(readGlossaryMap()).sort((a, b) => b.addedAt - a.addedAt)
}

export function saveGlossaryEntry(entry: GlossaryEntry): GlossaryWriteResult {
  const map = readGlossaryMap()
  map[entry.id] = entry
  return writeGlossaryMap(map)
}

export function deleteGlossaryEntry(id: string): GlossaryWriteResult {
  const map = readGlossaryMap()
  delete map[id]
  return writeGlossaryMap(map)
}

/** Sets or clears (blank text) the learner's note on a saved word. The note is free text: trimmed and length-capped. */
export function updateGlossaryNote(id: string, note: string): GlossaryWriteResult {
  const map = readGlossaryMap()
  const entry = map[id]
  if (!entry) return { ok: true }
  const cleaned = note.trim().slice(0, MAX_NOTE_LENGTH)
  const updated: GlossaryEntry = { ...entry }
  if (cleaned) updated.note = cleaned
  else delete updated.note
  map[id] = updated
  return writeGlossaryMap(map)
}
