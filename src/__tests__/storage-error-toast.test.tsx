import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import { StorageErrorToast } from '@/components/system/StorageErrorToast'
import { STORAGE_KEYS } from '@/constants/theme.constants'
import { setLanguage } from '@/lib/i18n/runtime'
import { MAX_GLOSSARY_ENTRIES, makeGlossaryEntryId, saveGlossaryEntry } from '@/lib/utils/glossaryStore'
import type { GlossaryEntry } from '@/types/glossary.types'

beforeEach(() => {
  window.localStorage.clear()
})

const entry = (word: string, addedAt = 1): GlossaryEntry => ({
  id: makeGlossaryEntryId(word, 'de'),
  word,
  languageCode: 'de',
  partOfSpeech: '',
  definition: '',
  example: null,
  addedAt,
})

function saveWhileStorageIsFull(word: string) {
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('The quota has been exceeded', 'QuotaExceededError')
  })
  act(() => {
    saveGlossaryEntry(entry(word))
  })
  setItem.mockRestore()
}

describe('the notice for a vocabulary change that was not saved', () => {
  it('stays out of the way while everything is saved', () => {
    render(<StorageErrorToast />)
    act(() => {
      saveGlossaryEntry(entry('Haus'))
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('tells the learner when the browser refused to store the change, and can be dismissed', () => {
    render(<StorageErrorToast />)

    saveWhileStorageIsFull('Haus')

    expect(screen.getByRole('alert')).toHaveTextContent('آخر تغيير')
    fireEvent.click(screen.getByRole('button', { name: 'حسناً' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says the vocabulary is full, with the limit, when the safety ceiling is reached', () => {
    const seeded: Record<string, GlossaryEntry> = {}
    for (let index = 0; index < MAX_GLOSSARY_ENTRIES; index += 1) {
      const seededEntry = entry(`wort${index}`, index)
      seeded[seededEntry.id] = seededEntry
    }
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, JSON.stringify(seeded))
    render(<StorageErrorToast />)

    act(() => {
      saveGlossaryEntry(entry('one-too-many'))
    })

    expect(screen.getByRole('alert')).toHaveTextContent(String(MAX_GLOSSARY_ENTRIES))
  })

  it('is written in English when the interface is English', () => {
    setLanguage('en', { persist: false })
    render(<StorageErrorToast />)

    saveWhileStorageIsFull('Haus')

    expect(screen.getByRole('alert')).toHaveTextContent('Your last change could not be saved')
  })
})
