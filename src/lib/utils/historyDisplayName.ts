import type { MessageKey } from '@/lib/i18n/runtime'
import type { WatchHistoryEntry } from '@/types/history.types'

/** Earlier versions saved these Arabic placeholders as if they were the video's title */
const LEGACY_PLACEHOLDERS: ReadonlySet<string> = new Set(['فيديو يوتيوب', 'فيديو Vimeo'])

/**
 * The name to show for a history entry: the title or file name that was saved, or, when no title could be read,
 * a placeholder in the interface language. The placeholder is chosen here and not saved, so it follows the
 * interface language instead of staying in the language that was active when the video was opened.
 */
export function resolveHistoryDisplayName(
  entry: Pick<WatchHistoryEntry, 'displayName' | 'source'>,
  t: (key: MessageKey) => string,
): string {
  const saved = entry.displayName.trim()
  if (saved && !LEGACY_PLACEHOLDERS.has(saved)) return saved
  switch (entry.source.type) {
    case 'youtube':
      return t('video.history.untitledYoutube')
    case 'vimeo':
      return t('video.history.untitledVimeo')
    case 'local':
      return entry.source.fileName
  }
}
