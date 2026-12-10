import { useEffect, useState } from 'react'
import { Clock, FileVideo, Captions, X } from 'lucide-react'
import { useWatchHistoryEntries } from '@/hooks/useWatchHistory'
import { formatRelativeTime } from '@/lib/utils/formatRelativeTime'
import { IconButton } from '@/components/ui/IconButton'
import type { WatchHistoryEntry } from '@/types/history.types'
import { useI18n } from '@/hooks/useI18n'
import { resolveHistoryDisplayName } from '@/lib/utils/historyDisplayName'

interface WatchHistoryListProps {
  /** فيديو يوتيوب أو Vimeo: يُحمَّل مباشرة بنقرة واحدة، بلا أي خطوة إضافية */
  onSelectYoutube: (videoId: string) => void
  onSelectVimeo: (videoId: string, hash: string | null) => void
  /**
   * فيديو محلي: لا يمكن إعادة فتح الملف تلقائياً (قيد أمان المتصفح الأساسي
   * يمنع أي موقع من الوصول لملف على القرص بلا اختيار المستخدم له صراحةً
   * في كل مرة) — هذا فقط يُظهر تذكيراً واضحاً باسم الملف المطلوب ويوجّه
   * لتبويب الرفع المحلي، ولا يُحمّل شيئاً بنفسه
   */
  onSelectLocal: (fileName: string) => void
}

/** The confirm step times out so a stray tap on "clear all" is never left armed */
const CLEAR_CONFIRM_TIMEOUT_MS = 4000

/**
 * سجل مشاهدات بسيط يعمل بلا أي خادم — كل بياناته من useWatchHistory
 * (localStorage)، ولا يُعرَض إطلاقاً إن كان السجل فارغاً (لا حاجة لحالة
 * "فارغ" هنا؛ VideoUrlForm أسفله يكفي وحده لأول زيارة)
 */
export function WatchHistoryList({ onSelectYoutube, onSelectVimeo, onSelectLocal }: WatchHistoryListProps) {
  const { t } = useI18n()
  const { entries, removeEntry, clearHistory } = useWatchHistoryEntries()
  const [isConfirmingClear, setIsConfirmingClear] = useState(false)

  useEffect(() => {
    if (!isConfirmingClear) return
    const timeoutId = window.setTimeout(() => setIsConfirmingClear(false), CLEAR_CONFIRM_TIMEOUT_MS)
    return () => window.clearTimeout(timeoutId)
  }, [isConfirmingClear])

  function handleConfirmClear() {
    clearHistory()
    setIsConfirmingClear(false)
  }

  if (entries.length === 0) return null

  function handleSelect(source: WatchHistoryEntry['source']) {
    switch (source.type) {
      case 'youtube':
        onSelectYoutube(source.videoId)
        return
      case 'vimeo':
        onSelectVimeo(source.videoId, source.hash)
        return
      case 'local':
        onSelectLocal(source.fileName)
        return
    }
  }

  return (
    <div className="mb-4 flex w-full flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs text-text-muted">
          <Clock size={12} aria-hidden="true" />
          {t('video.history.continue')}
        </span>
        {isConfirmingClear ? (
          <span role="group" aria-label={t('video.history.confirmGroup')} className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleConfirmClear}
              className="touch-hit rounded-sm px-2 py-1 text-xs font-medium text-error transition-colors hover:bg-error/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
            >
              {t('video.history.confirmClear')}
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmingClear(false)}
              className="touch-hit rounded-sm px-2 py-1 text-xs text-text-muted transition-colors hover:text-text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
            >
              {t('common.cancel')}
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setIsConfirmingClear(true)}
            className="touch-hit rounded-sm px-2 py-1 text-xs text-text-muted transition-colors hover:text-error focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
          >
            {t('video.history.clearAll')}
          </button>
        )}
      </div>

      <ul className="flex flex-col gap-1.5">
        {entries.slice(0, 8).map((entry) => {
          const hasRememberedSubtitles = Boolean(entry.subtitleFileNames.source || entry.subtitleFileNames.translation)
          const displayName = resolveHistoryDisplayName(entry, t)

          return (
            <li
              key={entry.videoKey}
              className="flex items-center gap-1 rounded-md border border-border bg-surface-elevated/50 p-1.5 transition-colors hover:border-console hover:bg-console/5"
            >
              <button
                type="button"
                onClick={() => handleSelect(entry.source)}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-sm p-0.5 text-start focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
              >
                {entry.thumbnailUrl ? (
                  <img
                    src={entry.thumbnailUrl}
                    alt=""
                    loading="lazy"
                    className="h-9 w-16 shrink-0 rounded-sm object-cover"
                  />
                ) : (
                  <span className="flex h-9 w-16 shrink-0 items-center justify-center rounded-sm bg-surface-elevated text-text-muted">
                    <FileVideo size={16} aria-hidden="true" />
                  </span>
                )}

                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span dir="auto" className="truncate text-[13px] font-medium text-text-primary">{displayName}</span>
                  <span className="flex items-center gap-1.5 text-xs text-text-muted">
                    <span>{formatRelativeTime(entry.lastWatchedAt)}</span>
                    {hasRememberedSubtitles && <Captions size={11} aria-hidden="true" />}
                  </span>
                </span>
              </button>

              <IconButton
                aria-label={t('video.history.remove', { name: displayName })}
                onClick={() => removeEntry(entry.videoKey)}
                className="h-7 w-7 shrink-0"
              >
                <X size={13} aria-hidden="true" />
              </IconButton>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
