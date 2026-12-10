import { describe, it, expect, beforeEach, vi } from 'vitest'
import {
  getGlossaryEntries,
  saveGlossaryEntry,
  deleteGlossaryEntry,
  makeGlossaryEntryId,
  updateGlossaryNote,
  GLOSSARY_CHANGED_EVENT,
  GLOSSARY_WRITE_FAILED_EVENT,
  GLOSSARY_CORRUPT_KEY,
  MAX_GLOSSARY_ENTRIES,
  MAX_NOTE_LENGTH,
} from './glossaryStore'
import { STORAGE_KEYS } from '@/constants/theme.constants'
import type { GlossaryEntry } from '@/types/glossary.types'

beforeEach(() => {
  window.localStorage.clear()
})

function makeEntry(overrides: Partial<GlossaryEntry> = {}): GlossaryEntry {
  const word = overrides.word ?? 'hello'
  const languageCode = overrides.languageCode ?? 'en'
  return {
    id: makeGlossaryEntryId(word, languageCode),
    word,
    languageCode,
    partOfSpeech: 'exclamation',
    definition: 'Used as a greeting.',
    example: null,
    addedAt: Date.now(),
    ...overrides,
  }
}

describe('glossaryStore', () => {
  it('returns an empty array when nothing has been saved yet', () => {
    expect(getGlossaryEntries()).toEqual([])
  })

  it('saves and retrieves an entry', () => {
    saveGlossaryEntry(makeEntry())
    const entries = getGlossaryEntries()
    expect(entries).toHaveLength(1)
    expect(entries[0]?.word).toBe('hello')
  })

  it('overwrites an existing entry with the same word and language instead of duplicating it', () => {
    saveGlossaryEntry(makeEntry({ definition: 'First definition' }))
    saveGlossaryEntry(makeEntry({ definition: 'Updated definition' }))

    const entries = getGlossaryEntries()
    expect(entries).toHaveLength(1)
    expect(entries[0]?.definition).toBe('Updated definition')
  })

  it('treats the same word in different languages as separate entries', () => {
    saveGlossaryEntry(makeEntry({ word: 'hola', languageCode: 'es' }))
    saveGlossaryEntry(makeEntry({ word: 'hola', languageCode: 'en' }))
    expect(getGlossaryEntries()).toHaveLength(2)
  })

  it('deletes an entry by id', () => {
    const entry = makeEntry()
    saveGlossaryEntry(entry)
    deleteGlossaryEntry(entry.id)
    expect(getGlossaryEntries()).toEqual([])
  })

  it('sorts entries with the most recently added first', () => {
    saveGlossaryEntry(makeEntry({ word: 'first', addedAt: 1000 }))
    saveGlossaryEntry(makeEntry({ word: 'second', addedAt: 2000 }))
    const entries = getGlossaryEntries()
    expect(entries.map((e) => e.word)).toEqual(['second', 'first'])
  })
})

describe('makeGlossaryEntryId', () => {
  it('is case-insensitive and trims whitespace on the word', () => {
    expect(makeGlossaryEntryId('  Hello  ', 'en')).toBe(makeGlossaryEntryId('hello', 'en'))
  })

  it('differs by language code', () => {
    expect(makeGlossaryEntryId('hola', 'es')).not.toBe(makeGlossaryEntryId('hola', 'en'))
  })
})

describe('glossaryStore — change announcements', () => {
  it('announces every save and delete so other parts of the app can refresh', () => {
    const listener = vi.fn()
    window.addEventListener(GLOSSARY_CHANGED_EVENT, listener)
    saveGlossaryEntry(makeEntry())
    expect(listener).toHaveBeenCalledTimes(1)
    deleteGlossaryEntry(makeEntry().id)
    expect(listener).toHaveBeenCalledTimes(2)
    window.removeEventListener(GLOSSARY_CHANGED_EVENT, listener)
  })
})

describe('updateGlossaryNote', () => {
  it('stores the note on the entry and keeps the rest of it', () => {
    const entry = makeEntry({ translation: 'مرحبا' })
    saveGlossaryEntry(entry)
    updateGlossaryNote(entry.id, '  used when meeting someone  ')
    const saved = getGlossaryEntries()[0]
    expect(saved?.note).toBe('used when meeting someone')
    expect(saved?.translation).toBe('مرحبا')
  })

  it('removes the note when it is cleared', () => {
    const entry = makeEntry({ note: 'old' })
    saveGlossaryEntry(entry)
    updateGlossaryNote(entry.id, '   ')
    expect(getGlossaryEntries()[0]).not.toHaveProperty('note')
  })

  it('cuts a very long note to the limit', () => {
    const entry = makeEntry()
    saveGlossaryEntry(entry)
    updateGlossaryNote(entry.id, 'x'.repeat(MAX_NOTE_LENGTH + 50))
    expect(getGlossaryEntries()[0]?.note).toHaveLength(MAX_NOTE_LENGTH)
  })

  it('does nothing for a word that is not saved', () => {
    const listener = vi.fn()
    window.addEventListener(GLOSSARY_CHANGED_EVENT, listener)
    updateGlossaryNote('en::ghost', 'note')
    expect(getGlossaryEntries()).toEqual([])
    expect(listener).not.toHaveBeenCalled()
    window.removeEventListener(GLOSSARY_CHANGED_EVENT, listener)
  })
})

describe('glossaryStore — nothing is lost silently', () => {
  it('keeps every word however many are saved: the oldest are never dropped', () => {
    for (let index = 0; index < 350; index += 1) saveGlossaryEntry(makeEntry({ word: `word${index}`, addedAt: index }))
    const entries = getGlossaryEntries()
    expect(entries).toHaveLength(350)
    expect(entries[entries.length - 1]?.word).toBe('word0')
  })

  it('refuses a new word beyond the safety ceiling instead of deleting an old one', () => {
    const seeded: Record<string, GlossaryEntry> = {}
    for (let index = 0; index < MAX_GLOSSARY_ENTRIES; index += 1) {
      const entry = makeEntry({ word: `word${index}`, addedAt: index })
      seeded[entry.id] = entry
    }
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, JSON.stringify(seeded))

    const listener = vi.fn()
    window.addEventListener(GLOSSARY_WRITE_FAILED_EVENT, listener)
    const result = saveGlossaryEntry(makeEntry({ word: 'one-too-many' }))
    window.removeEventListener(GLOSSARY_WRITE_FAILED_EVENT, listener)

    expect(result).toEqual({ ok: false, reason: 'full' })
    expect(listener).toHaveBeenCalledTimes(1)
    expect(getGlossaryEntries()).toHaveLength(MAX_GLOSSARY_ENTRIES)
    expect(getGlossaryEntries().some((entry) => entry.word === 'word0')).toBe(true)
  })

  it('still lets a full vocabulary update a word it already has', () => {
    const seeded: Record<string, GlossaryEntry> = {}
    for (let index = 0; index < MAX_GLOSSARY_ENTRIES; index += 1) {
      const entry = makeEntry({ word: `word${index}`, addedAt: index })
      seeded[entry.id] = entry
    }
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, JSON.stringify(seeded))

    const result = saveGlossaryEntry(makeEntry({ word: 'word5', definition: 'changed', addedAt: 5 }))

    expect(result).toEqual({ ok: true })
    expect(getGlossaryEntries().find((entry) => entry.word === 'word5')?.definition).toBe('changed')
  })
})

describe('glossaryStore — failed writes are reported', () => {
  it('reports the failure, announces it and keeps what was saved before', () => {
    saveGlossaryEntry(makeEntry({ word: 'kept' }))
    const listener = vi.fn()
    window.addEventListener(GLOSSARY_WRITE_FAILED_EVENT, listener)
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded', 'QuotaExceededError')
    })

    const result = saveGlossaryEntry(makeEntry({ word: 'lost' }))

    setItem.mockRestore()
    window.removeEventListener(GLOSSARY_WRITE_FAILED_EVENT, listener)
    expect(result).toEqual({ ok: false, reason: 'storage' })
    expect(listener).toHaveBeenCalledTimes(1)
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ reason: 'storage' })
    expect(getGlossaryEntries().map((entry) => entry.word)).toEqual(['kept'])
  })

  it('does not announce a change that did not happen', () => {
    const changed = vi.fn()
    window.addEventListener(GLOSSARY_CHANGED_EVENT, changed)
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded', 'QuotaExceededError')
    })

    saveGlossaryEntry(makeEntry())

    setItem.mockRestore()
    window.removeEventListener(GLOSSARY_CHANGED_EVENT, changed)
    expect(changed).not.toHaveBeenCalled()
  })

  it('returns a success result for save, delete and note changes', () => {
    const entry = makeEntry()
    expect(saveGlossaryEntry(entry)).toEqual({ ok: true })
    expect(updateGlossaryNote(entry.id, 'a note')).toEqual({ ok: true })
    expect(deleteGlossaryEntry(entry.id)).toEqual({ ok: true })
  })
})

describe('glossaryStore — damaged data', () => {
  const parked = () => window.localStorage.getItem(GLOSSARY_CORRUPT_KEY)

  it('parks unreadable text instead of overwriting it with the next save', () => {
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, '{"broken":')

    expect(getGlossaryEntries()).toEqual([])
    saveGlossaryEntry(makeEntry({ word: 'fresh' }))

    expect(getGlossaryEntries().map((entry) => entry.word)).toEqual(['fresh'])
    expect(parked()).toBe('{"broken":')
  })

  it('treats a value that is not an object of words as unreadable and parks it', () => {
    for (const raw of ['[1,2,3]', '"text"', '42']) {
      window.localStorage.clear()
      window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, raw)
      expect(getGlossaryEntries()).toEqual([])
      expect(parked()).toBe(raw)
    }
  })

  it('keeps the readable words when some entries are damaged, and parks the original', () => {
    const good = makeEntry({ word: 'good' })
    const raw = JSON.stringify({ [good.id]: good, junk: 'text', nothing: null, noWord: { id: 'x' } })
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, raw)

    expect(getGlossaryEntries().map((entry) => entry.word)).toEqual(['good'])
    expect(parked()).toBe(raw)
  })

  it('leaves a healthy vocabulary alone', () => {
    saveGlossaryEntry(makeEntry())
    getGlossaryEntries()
    expect(parked()).toBeNull()
  })

  it('keeps the first parked copy rather than replacing it with a later one', () => {
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, 'first-damage')
    getGlossaryEntries()
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, 'second-damage')
    getGlossaryEntries()
    expect(parked()).toBe('first-damage')
  })

  it('still loads an older entry that has no date added', () => {
    const older: Record<string, unknown> = { ...makeEntry({ word: 'old' }) }
    delete older.addedAt
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, JSON.stringify({ [makeGlossaryEntryId('old', 'en')]: older }))

    expect(getGlossaryEntries()).toMatchObject([{ word: 'old', addedAt: 0 }])
    expect(parked()).toBeNull()
  })

  it('keeps an entry whose optional fields are damaged: the screens that show them cope with that', () => {
    const odd = { ...makeEntry({ word: 'odd' }), review: 'broken', context: 42 }
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, JSON.stringify({ [odd.id]: odd }))

    expect(getGlossaryEntries().map((entry) => entry.word)).toEqual(['odd'])
    expect(parked()).toBeNull()
  })
})
