/**
 * Interface languages (the language of the app's own text), kept apart on purpose from the languages the user
 * learns, the subtitle track languages (`src/constants/languages.ts`) and the speech voices: switching the
 * interface never touches any of those.
 */
export type InterfaceLanguage = 'ar' | 'en'
export type TextDirection = 'rtl' | 'ltr'

export interface InterfaceLanguageInfo {
  code: InterfaceLanguage
  /** Always written in the language itself, so a user who cannot read the current interface can still find it */
  nativeLabel: string
  dir: TextDirection
}

const ARABIC: InterfaceLanguageInfo = { code: 'ar', nativeLabel: 'العربية', dir: 'rtl' }
const ENGLISH: InterfaceLanguageInfo = { code: 'en', nativeLabel: 'English', dir: 'ltr' }

export const INTERFACE_LANGUAGES: readonly InterfaceLanguageInfo[] = [ARABIC, ENGLISH]

/** What the product was before it had a choice: new visitors whose browser language is neither Arabic nor English */
export const DEFAULT_INTERFACE_LANGUAGE: InterfaceLanguage = 'ar'

export function isInterfaceLanguage(value: unknown): value is InterfaceLanguage {
  return INTERFACE_LANGUAGES.some((language) => language.code === value)
}

export function getInterfaceLanguageInfo(language: InterfaceLanguage): InterfaceLanguageInfo {
  return language === 'en' ? ENGLISH : ARABIC
}

export function getDirection(language: InterfaceLanguage): TextDirection {
  return getInterfaceLanguageInfo(language).dir
}

/** First browser-preferred language (in the browser's own order) that the interface supports, or null */
export function detectBrowserLanguage(preferred: readonly string[] | undefined): InterfaceLanguage | null {
  for (const tag of preferred ?? []) {
    const primary = tag.toLowerCase().split('-')[0]
    if (isInterfaceLanguage(primary)) return primary
  }
  return null
}

/** An explicit stored choice always wins; then the browser's preference; then the product default */
export function resolveInitialLanguage(stored: unknown, preferred: readonly string[] | undefined): InterfaceLanguage {
  if (isInterfaceLanguage(stored)) return stored
  return detectBrowserLanguage(preferred) ?? DEFAULT_INTERFACE_LANGUAGE
}
