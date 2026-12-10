import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useI18n } from '@/hooks/useI18n'

interface FeatureErrorNoticeProps {
  /** Closes the panel that failed */
  onClose: () => void
}

/** What a panel's error boundary shows: one panel failed, the rest of the app keeps working */
export function FeatureErrorNotice({ onClose }: FeatureErrorNoticeProps) {
  const { t } = useI18n()

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-60 flex justify-center px-4">
      <div
        role="alert"
        className="pointer-events-auto flex max-w-md flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-elevated px-4 py-3 text-sm shadow-elevated"
      >
        <AlertTriangle size={18} className="shrink-0 text-error" aria-hidden="true" />
        <span className="min-w-[14rem] flex-1 text-text-primary">{t('app.error.feature.body')}</span>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button size="sm" onClick={() => window.location.reload()}>
            {t('common.reloadPage')}
          </Button>
        </div>
      </div>
    </div>
  )
}
