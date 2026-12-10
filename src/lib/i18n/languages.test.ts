import { describe, it, expect } from 'vitest'
import {
  DEFAULT_INTERFACE_LANGUAGE,
  INTERFACE_LANGUAGES,
  detectBrowserLanguage,
  getDirection,
  isInterfaceLanguage,
  resolveInitialLanguage,
} from './languages'

describe('interface languages', () => {
  it('offers Arabic (right-to-left) and English (left-to-right), each named in its own language', () => {
    expect(INTERFACE_LANGUAGES.map((language) => [language.code, language.dir, language.nativeLabel])).toEqual([
      ['ar', 'rtl', 'العربية'],
      ['en', 'ltr', 'English'],
    ])
  })

  it('maps each language to its text direction', () => {
    expect(getDirection('ar')).toBe('rtl')
    expect(getDirection('en')).toBe('ltr')
  })

  it('accepts only supported language codes', () => {
    expect(isInterfaceLanguage('ar')).toBe(true)
    expect(isInterfaceLanguage('en')).toBe(true)
    expect(isInterfaceLanguage('fr')).toBe(false)
    expect(isInterfaceLanguage('EN')).toBe(false)
    expect(isInterfaceLanguage(null)).toBe(false)
    expect(isInterfaceLanguage(undefined)).toBe(false)
  })
})

describe('detectBrowserLanguage', () => {
  it('takes the first supported language in the browser order, ignoring the region', () => {
    expect(detectBrowserLanguage(['en-US', 'ar'])).toBe('en')
    expect(detectBrowserLanguage(['de-DE', 'ar-EG', 'en'])).toBe('ar')
    expect(detectBrowserLanguage(['EN-gb'])).toBe('en')
  })

  it('returns null when no preferred language is supported or none is given', () => {
    expect(detectBrowserLanguage(['fr-FR', 'de'])).toBeNull()
    expect(detectBrowserLanguage([])).toBeNull()
    expect(detectBrowserLanguage(undefined)).toBeNull()
  })
})

describe('resolveInitialLanguage', () => {
  it('lets an explicit stored choice win over the browser language', () => {
    expect(resolveInitialLanguage('ar', ['en-US'])).toBe('ar')
    expect(resolveInitialLanguage('en', ['ar-SA'])).toBe('en')
  })

  it('uses the browser language when nothing valid is stored', () => {
    expect(resolveInitialLanguage(null, ['en-US'])).toBe('en')
    expect(resolveInitialLanguage('fr', ['en-US'])).toBe('en')
    expect(resolveInitialLanguage(42, ['ar'])).toBe('ar')
  })

  it('falls back to the product default (Arabic) when the browser language is not supported', () => {
    expect(DEFAULT_INTERFACE_LANGUAGE).toBe('ar')
    expect(resolveInitialLanguage(null, ['fr-FR'])).toBe('ar')
    expect(resolveInitialLanguage(null, undefined)).toBe('ar')
  })
})
