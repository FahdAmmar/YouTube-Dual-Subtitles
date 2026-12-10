import { useState } from 'react'
import { AlertTriangle, Download, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useI18n } from '@/hooks/useI18n'

type Notice = 'downloaded' | 'downloadFailed' | 'resetFailed'

/**
 * Shown in place of the whole app after an unexpected render error. Reloading is the first way out; the other two
 * exist for the case where the saved data is what breaks the app: download a copy first, and only then (after a
 * confirmation) delete everything that was saved in this browser.
 */
export function AppErrorScreen() {
  const { t } = useI18n()
  const [notice, setNotice] = useState<Notice | null>(null)
  const [isConfirmingReset, setIsConfirmingReset] = useState(false)

  async function handleDownload() {
    try {
      // Loaded on demand: the first download should not carry code that only a crashed app needs
      const [{ createBackup, backupFileName }, { downloadTextFile }] = await Promise.all([
        import('@/lib/utils/backup'),
        import('@/lib/subtitles/serializeSRT'),
      ])
      downloadTextFile(JSON.stringify(await createBackup()), backupFileName())
      setNotice('downloaded')
    } catch {
      setNotice('downloadFailed')
    }
  }

  async function handleReset() {
    try {
      const { resetAppData } = await import('@/lib/utils/resetAppData')
      if (await resetAppData()) {
        window.location.reload()
        return
      }
    } catch {
      // Falls through to the message below
    }
    setIsConfirmingReset(false)
    setNotice('resetFailed')
  }

  const noticeText =
    notice === 'downloaded'
      ? t('app.error.downloadDone')
      : notice === 'downloadFailed'
        ? t('app.error.downloadFailed')
        : notice === 'resetFailed'
          ? t('app.error.resetFailed')
          : null

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-bg px-6 text-center">
      <AlertTriangle size={32} className="text-error" aria-hidden="true" />
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-bold text-text-primary">{t('app.error.title')}</h1>
        <p className="max-w-sm text-sm text-text-secondary">{t('app.error.body')}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button onClick={() => window.location.reload()}>{t('common.reloadPage')}</Button>
        <Button variant="secondary" onClick={handleDownload}>
          <Download size={16} aria-hidden="true" />
          {t('app.error.downloadData')}
        </Button>
      </div>

      {noticeText && (
        <p role="status" className="max-w-sm text-sm text-text-secondary">
          {noticeText}
        </p>
      )}

      {isConfirmingReset ? (
        <div
          role="group"
          aria-label={t('app.error.resetData')}
          className="flex max-w-sm flex-col items-center gap-3 rounded-lg border border-border bg-surface-elevated p-4"
        >
          <p className="text-sm text-text-primary">{t('app.error.resetWarning')}</p>
          <div className="flex gap-2">
            {/* The safe choice has the focus: Enter by reflex must not delete anything */}
            <Button size="sm" variant="secondary" autoFocus onClick={() => setIsConfirmingReset(false)}>
              {t('common.cancel')}
            </Button>
            <Button size="sm" variant="secondary" className="border-error text-error" onClick={handleReset}>
              {t('app.error.resetConfirm')}
            </Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setIsConfirmingReset(true)}>
          <Trash2 size={15} aria-hidden="true" />
          {t('app.error.resetData')}
        </Button>
      )}
    </div>
  )
}
