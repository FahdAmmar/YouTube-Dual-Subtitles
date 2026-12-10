import { useMemo, useSyncExternalStore } from 'react'
import { getDirection, type InterfaceLanguage, type TextDirection } from '@/lib/i18n/languages'
import {
  getLanguage,
  setLanguage,
  subscribeLanguage,
  translateIn,
  translatePluralIn,
  type MessageKey,
  type PluralKey,
} from '@/lib/i18n/runtime'
import type { MessageParams } from '@/lib/i18n/translator'

export interface UseI18nResult {
  language: InterfaceLanguage
  dir: TextDirection
  /** Translates `key` in the current language; a new function whenever the language changes, so memoised callers refresh */
  t: (key: MessageKey, params?: MessageParams) => string
  /** Translates a plural message (`<baseKey>.one`, `<baseKey>.other`, ...) for `count`; `{count}` is filled in automatically */
  tp: (baseKey: PluralKey, count: number, params?: MessageParams) => string
  /** Switches the language; resolves when it is done (a language not loaded yet is fetched first) */
  setLanguage: (language: InterfaceLanguage) => Promise<void>
}

/**
 * The interface language and the functions that translate with it. The language lives in a small store
 * (`lib/i18n/runtime`) rather than in a context provider, so any component can call this hook without a wrapper
 * and code outside React can translate through the same store. The component re-renders when the language changes.
 */
export function useI18n(): UseI18nResult {
  const language = useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage)
  return useMemo<UseI18nResult>(
    () => ({
      language,
      dir: getDirection(language),
      t: (key, params) => translateIn(language, key, params),
      tp: (baseKey, count, params) => translatePluralIn(language, baseKey, count, params),
      setLanguage,
    }),
    [language],
  )
}
