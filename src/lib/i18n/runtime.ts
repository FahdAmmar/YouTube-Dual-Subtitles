import type { ar } from '@/i18n/locales/ar'
import {
  getDirection,
  getInterfaceLanguageInfo,
  resolveInitialLanguage,
  isInterfaceLanguage,
  type InterfaceLanguage,
  type TextDirection,
} from './languages'
import { createTranslator, type Catalog, type MessageParams, type Translator } from './translator'
import { readStoredLanguage, writeStoredLanguage } from '@/lib/utils/languageStore'

/** Every message the app can show; the Arabic catalog is the source and the English one must define the same keys */
export type MessageKey = keyof typeof ar

/** Keys that come in plural forms (`<base>.one`, `<base>.other`, ...) are looked up by their base name */
export type PluralKey = { [K in MessageKey]: K extends `${infer Base}.other` ? Base : never }[MessageKey]

/**
 * Each language is its own chunk, loaded when it is needed: the first page downloads only the language in use
 * (the type import above costs nothing at run time), and the other one is fetched when the user switches to it.
 */
const CATALOG_LOADERS: Readonly<Record<InterfaceLanguage, () => Promise<Catalog>>> = {
  ar: () => import('@/i18n/locales/ar').then((module) => module.ar),
  en: () => import('@/i18n/locales/en').then((module) => module.en),
}

/** When a key is missing in the active language, try the other one before giving up */
const FALLBACK_CHAIN: Readonly<Record<InterfaceLanguage, readonly InterfaceLanguage[]>> = {
  ar: ['ar', 'en'],
  en: ['en', 'ar'],
}

const loadedCatalogs: Partial<Record<InterfaceLanguage, Catalog>> = {}
const pendingLoads: Partial<Record<InterfaceLanguage, Promise<void>>> = {}
const translators: Partial<Record<InterfaceLanguage, Translator>> = {}
const listeners = new Set<() => void>()
let currentLanguage: InterfaceLanguage | null = null

function reportMissingKey(key: string): void {
  if (import.meta.env?.DEV) console.warn(`[i18n] missing translation key: ${key}`)
}

function getTranslator(language: InterfaceLanguage): Translator {
  let translator = translators[language]
  if (!translator) {
    const chain = FALLBACK_CHAIN[language].flatMap((code) => {
      const catalog = loadedCatalogs[code]
      return catalog ? [catalog] : []
    })
    translator = createTranslator(language, chain, reportMissingKey)
    translators[language] = translator
  }
  return translator
}

/** Loads a language's messages (once; later calls share the result). Everything else needs them loaded first. */
export function loadCatalog(language: InterfaceLanguage): Promise<void> {
  if (loadedCatalogs[language]) return Promise.resolve()
  let pending = pendingLoads[language]
  if (!pending) {
    pending = CATALOG_LOADERS[language]()
      .then((catalog) => {
        loadedCatalogs[language] = catalog
        // A translator built before this catalog arrived has a shorter fallback chain
        delete translators.ar
        delete translators.en
      })
      .finally(() => {
        delete pendingLoads[language]
      })
    pendingLoads[language] = pending
  }
  return pending
}

function getBrowserLanguages(): readonly string[] | undefined {
  if (typeof navigator === 'undefined') return undefined
  return navigator.languages?.length ? navigator.languages : [navigator.language]
}

/** Resolved on first use (not at import) so that importing this module never reads storage or touches the page */
export function getLanguage(): InterfaceLanguage {
  if (currentLanguage === null) {
    currentLanguage = resolveInitialLanguage(readStoredLanguage(), getBrowserLanguages())
  }
  return currentLanguage
}

export function getLanguageDirection(): TextDirection {
  return getDirection(getLanguage())
}

/** Mirrors the language onto the page: `lang` and `dir` drive fonts, hyphenation, screen readers and every `rtl:`/`ltr:` style */
function applyToDocument(language: InterfaceLanguage): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.lang = language
  root.dir = getInterfaceLanguageInfo(language).dir
  document.title = getTranslator(language).t('app.documentTitle')
}

/**
 * Call once at startup and wait for it before the first render: it loads the messages of the language in use and
 * gives the page its `lang`/`dir`, so nothing is drawn in the wrong language or direction. If those messages cannot
 * be loaded the other language is used, so the interface is never drawn as bare message keys when avoidable.
 */
export async function initI18n(): Promise<void> {
  const wanted = getLanguage()
  try {
    await loadCatalog(wanted)
  } catch (error) {
    console.error(`[i18n] could not load the ${wanted} messages`, error)
    const other = FALLBACK_CHAIN[wanted].find((code) => code !== wanted)
    if (other) {
      try {
        await loadCatalog(other)
        currentLanguage = other
      } catch (fallbackError) {
        console.error(`[i18n] could not load the ${other} messages either`, fallbackError)
      }
    }
  }
  applyToDocument(getLanguage())
}

export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Switches the interface language. The page's `lang`/`dir` change before the listeners run, so a component that reads
 * the direction while re-rendering already sees the new one. A language whose messages are not loaded yet is loaded
 * first (the returned promise settles when the switch is done); one that is loaded switches at once.
 * `persist: false` is for tests and previews.
 */
export function setLanguage(language: InterfaceLanguage, options: { persist?: boolean } = {}): Promise<void> {
  if (!isInterfaceLanguage(language)) return Promise.resolve()
  const persist = options.persist ?? true

  function apply(): void {
    if (language !== currentLanguage) {
      currentLanguage = language
      applyToDocument(language)
      listeners.forEach((listener) => listener())
    }
    if (persist) writeStoredLanguage(language)
  }

  if (loadedCatalogs[language]) {
    apply()
    return Promise.resolve()
  }
  return loadCatalog(language).then(apply, (error: unknown) => {
    console.error(`[i18n] could not load the ${language} messages; the interface language stays as it is`, error)
  })
}

export function translateIn(
  language: InterfaceLanguage,
  key: MessageKey,
  params?: MessageParams,
): string {
  return getTranslator(language).t(key, params)
}

export function translatePluralIn(
  language: InterfaceLanguage,
  baseKey: PluralKey,
  count: number,
  params?: MessageParams,
): string {
  return getTranslator(language).tp(baseKey, count, params)
}

/** For code outside React (parsers, hooks' error messages, formatters): translates at call time in the current language */
export function translate(key: MessageKey, params?: MessageParams): string {
  return translateIn(getLanguage(), key, params)
}

export function translatePlural(baseKey: PluralKey, count: number, params?: MessageParams): string {
  return translatePluralIn(getLanguage(), baseKey, count, params)
}
