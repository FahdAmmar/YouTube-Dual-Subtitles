import { Loader2, AlertTriangle } from 'lucide-react'
import { useI18n } from '@/hooks/useI18n'

interface YouTubePlayerViewProps {
  containerId: string
  isReady: boolean
  loadError: string | null
  /** The code YouTube reported with the error, shown so a problem can be told apart and reported accurately */
  loadErrorCode?: number | null
}

/**
 * الحاوية البصرية للمشغّل. لاحظ أن هذا المكوّن لا "يُنشئ" iframe يدوياً —
 * useYouTubePlayer يُنشئ داخل العنصر ذي المعرّف containerId عنصراً فرعياً
 * ومكتبة يوتيوب هي التي تستبدله بعنصر iframe خاص بها بعد التحميل، فيبقى
 * العنصر الذي رسمه React نفسه في مكانه عند إتلاف المشغّل. نستخدم نسبة عرض
 * إلى ارتفاع 16:9 ثابتة عبر aspect-video لمنع القفزات في التخطيط (تحسين CLS)
 */
export function YouTubePlayerView({ containerId, isReady, loadError, loadErrorCode = null }: YouTubePlayerViewProps) {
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
          {loadErrorCode !== null && (
            <p className="text-xs text-text-secondary">
              {t('video.error.youtube.codeLabel')} <bdi dir="ltr">{loadErrorCode}</bdi>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
