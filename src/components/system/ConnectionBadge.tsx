import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { useI18n } from '@/hooks/useI18n'

/**
 * Shown only while offline. Subtitles, saved words and reviews all work without a connection; what stops is the
 * video itself (YouTube/Vimeo) and the online word lookup, so the badge says that instead of leaving the learner guessing.
 */
export function ConnectionBadge() {
  const { t } = useI18n()
  const isOnline = useOnlineStatus()
  if (isOnline) return null
  return (
    <span
      role="status"
      aria-label={t('app.connection.label')}
      title={t('app.connection.offlineHint')}
      className="flex items-center gap-1.5 rounded-full border border-warning/50 bg-warning/10 px-2.5 py-1 text-xs font-medium text-text-primary"
    >
      <WifiOff size={13} className="text-warning" aria-hidden="true" />
      {t('app.connection.offline')}
    </span>
  )
}
