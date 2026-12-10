import { STORAGE_KEYS } from '@/constants/theme.constants'
import { GLOSSARY_CORRUPT_KEY } from './glossaryStore'
import { clearLookupCache } from './lookupCache'
import { clearSubtitleContent } from './subtitleContentStore'

/**
 * Deletes everything this app saved in the browser (settings, history, vocabulary, bookmarks, subtitle files, the
 * parked copy of damaged vocabulary data and the lookup cache). Nothing else on the same origin is touched.
 * It is the last resort of the error screen when saved data is what keeps the app from starting, and it is only
 * offered after a confirmation. Resolves to false when something could not be removed.
 */
export async function resetAppData(): Promise<boolean> {
  let complete = true
  try {
    for (const key of Object.values(STORAGE_KEYS)) window.localStorage.removeItem(key)
    window.localStorage.removeItem(GLOSSARY_CORRUPT_KEY)
  } catch {
    complete = false
  }
  clearLookupCache()
  if (!(await clearSubtitleContent())) complete = false
  return complete
}
