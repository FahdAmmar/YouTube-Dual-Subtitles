import { STORAGE_KEYS } from '@/constants/theme.constants'
import { isInterfaceLanguage, type InterfaceLanguage } from '@/lib/i18n/languages'

/** The saved interface language, or null when nothing valid is stored (first visit, corrupt data, blocked storage) */
export function readStoredLanguage(): InterfaceLanguage | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.LANGUAGE)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return isInterfaceLanguage(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function writeStoredLanguage(language: InterfaceLanguage): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.LANGUAGE, JSON.stringify(language))
  } catch {
    // Quota or private browsing: the choice still applies to this session, it just is not remembered
  }
}
