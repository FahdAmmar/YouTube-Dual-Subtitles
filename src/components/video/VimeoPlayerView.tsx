import { Loader2, AlertTriangle } from 'lucide-react'
import { useI18n } from '@/hooks/useI18n'

interface VimeoPlayerViewProps {
  containerId: string
  isReady: boolean
  loadError: string | null
}

/**
 * الحاوية البصرية لمشغّل Vimeo. بنفس فلسفة YouTubePlayerView تماماً: هذا
 * المكوّن لا "يُنشئ" iframe يدوياً — مكتبة Vimeo نفسها (عبر useVimeoPlayer)
 * تستبدل العنصر ذا المعرّف containerId بعنصر iframe خاص بها بعد التحميل.
 * نسبة عرض إلى ارتفاع 16:9 ثابتة عبر aspect-video لمنع القفزات في
 * التخطيط (تحسين CLS)
 */
export function VimeoPlayerView({ containerId, isReady, loadError }: VimeoPlayerViewProps) {
  const { t } = useI18n()
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black shadow-elevated">
      <div id={containerId} className="h-full w-full" />

      {!isReady && !loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90">
          <Loader2 size={28} className="animate-spin text-text-muted" aria-hidden="true" />
          <span className="sr-only">{t('video.loading')}</span>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/90 px-6 text-center">
          <AlertTriangle size={26} className="text-error" aria-hidden="true" />
          <p role="alert" className="text-sm text-text-secondary">
            {loadError}
          </p>
        </div>
      )}
    </div>
  )
}
