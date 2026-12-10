import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readStoredLanguage, writeStoredLanguage } from './languageStore'
import { STORAGE_KEYS } from '@/constants/theme.constants'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('languageStore', () => {
  it('returns null when nothing is stored', () => {
    expect(readStoredLanguage()).toBeNull()
  })

  it('round-trips a supported language', () => {
    writeStoredLanguage('en')
    expect(window.localStorage.getItem(STORAGE_KEYS.LANGUAGE)).toBe('"en"')
    expect(readStoredLanguage()).toBe('en')
    writeStoredLanguage('ar')
    expect(readStoredLanguage()).toBe('ar')
  })

  it('ignores corrupt or unsupported stored values instead of throwing', () => {
    for (const raw of ['not json', '"fr"', '42', 'null', '{"a":1}', '']) {
      window.localStorage.setItem(STORAGE_KEYS.LANGUAGE, raw)
      expect(readStoredLanguage()).toBeNull()
    }
  })

  it('does not throw when storage refuses the write (quota, private browsing)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(() => writeStoredLanguage('en')).not.toThrow()
  })

  it('does not throw when storage refuses the read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(readStoredLanguage()).toBeNull()
  })
})
