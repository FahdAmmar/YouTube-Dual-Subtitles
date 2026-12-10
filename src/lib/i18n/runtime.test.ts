import { describe, it, expect, beforeEach, vi } from 'vitest'
import { getLanguage, getLanguageDirection, loadCatalog, setLanguage, subscribeLanguage, translate, translateIn } from './runtime'
import { STORAGE_KEYS } from '@/constants/theme.constants'

await Promise.all([loadCatalog('ar'), loadCatalog('en')])

beforeEach(() => {
  window.localStorage.clear()
  setLanguage('ar', { persist: false })
})

describe('interface language store', () => {
  it('switches the language and the direction together', () => {
    setLanguage('en', { persist: false })
    expect(getLanguage()).toBe('en')
    expect(getLanguageDirection()).toBe('ltr')

    setLanguage('ar', { persist: false })
    expect(getLanguage()).toBe('ar')
    expect(getLanguageDirection()).toBe('rtl')
  })

  it('mirrors the language onto the document: lang, dir and the page title', () => {
    setLanguage('en', { persist: false })
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.title).toBe(translateIn('en', 'app.documentTitle'))

    setLanguage('ar', { persist: false })
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.title).toBe(translateIn('ar', 'app.documentTitle'))
  })

  it('has already updated the document when subscribers are told, so they read the new direction', () => {
    let directionSeenBySubscriber = ''
    const unsubscribe = subscribeLanguage(() => {
      directionSeenBySubscriber = document.documentElement.dir
    })
    setLanguage('en', { persist: false })
    unsubscribe()
    expect(directionSeenBySubscriber).toBe('ltr')
  })

  it('notifies subscribers once per real change and not at all after unsubscribing', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeLanguage(listener)

    setLanguage('en', { persist: false })
    setLanguage('en', { persist: false })
    expect(listener).toHaveBeenCalledTimes(1)

    unsubscribe()
    setLanguage('ar', { persist: false })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('remembers the choice in localStorage, and only when asked to', () => {
    setLanguage('en', { persist: false })
    expect(window.localStorage.getItem(STORAGE_KEYS.LANGUAGE)).toBeNull()

    setLanguage('en')
    expect(window.localStorage.getItem(STORAGE_KEYS.LANGUAGE)).toBe('"en"')

    setLanguage('ar')
    expect(window.localStorage.getItem(STORAGE_KEYS.LANGUAGE)).toBe('"ar"')
  })

  it('ignores a language it does not support', () => {
    setLanguage('fr' as never, { persist: false })
    expect(getLanguage()).toBe('ar')
  })

  it('leaves the learning and subtitle settings untouched', () => {
    window.localStorage.setItem(STORAGE_KEYS.TRACK_LANGUAGES, '{"source":"de","translation":"ar"}')
    window.localStorage.setItem(STORAGE_KEYS.SPEECH_VOICES, '{"de":"voice-1"}')
    setLanguage('en')
    expect(window.localStorage.getItem(STORAGE_KEYS.TRACK_LANGUAGES)).toBe('{"source":"de","translation":"ar"}')
    expect(window.localStorage.getItem(STORAGE_KEYS.SPEECH_VOICES)).toBe('{"de":"voice-1"}')
  })
})

describe('translate', () => {
  it('translates in the current language and follows a switch', () => {
    expect(translate('common.close')).toBe('إغلاق')
    setLanguage('en', { persist: false })
    expect(translate('common.close')).toBe('Close')
  })

  it('translates into a given language regardless of the current one', () => {
    expect(translateIn('en', 'common.close')).toBe('Close')
    expect(translateIn('ar', 'common.close')).toBe('إغلاق')
  })
})
