import { useRef, useState, type ChangeEvent } from 'react'
import { Download, Upload, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { downloadTextFile } from '@/lib/subtitles/serializeSRT'
import { createBackup, parseBackup, applyBackup, backupFileName, BackupError, MAX_BACKUP_BYTES } from '@/lib/utils/backup'
import { useI18n } from '@/hooks/useI18n'
import type { MessageKey } from '@/lib/i18n/runtime'

type Status =
  | { kind: 'idle' }
  | { kind: 'exported' }
  | { kind: 'restored' }
  | { kind: 'error'; messageKey: MessageKey }

function toErrorKey(error: unknown): MessageKey {
  return error instanceof BackupError ? error.key : 'settings.backup.unexpectedError'
}

/**
 * نسخ احتياطي واستعادة لبيانات المتصفح المحلية (الإعدادات، السجل، المفردات،
 * ملفات الترجمة). الاستعادة تستبدل القيم الموجودة في الملف فقط، وتتطلب إعادة
 * تحميل الصفحة لأن حالة React الحالية لا تُقرأ من التخزين إلا عند الإقلاع
 */
export function BackupPanel() {
  const { t } = useI18n()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  async function handleExport() {
    try {
      downloadTextFile(JSON.stringify(await createBackup()), backupFileName())
      setStatus({ kind: 'exported' })
    } catch (error) {
      setStatus({ kind: 'error', messageKey: toErrorKey(error) })
    }
  }

  async function handleFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Reset so choosing the same file twice still fires onChange
    event.target.value = ''
    if (!file) return

    try {
      if (file.size > MAX_BACKUP_BYTES) throw new BackupError('settings.backup.error.tooLarge')
      await applyBackup(parseBackup(await file.text()))
      setStatus({ kind: 'restored' })
    } catch (error) {
      setStatus({ kind: 'error', messageKey: toErrorKey(error) })
    }
  }

  return (
    <div className="flex flex-col gap-2 border-s-4 border-border ps-4">
      <h3 className="text-sm font-semibold text-text-primary">{t('settings.backup.title')}</h3>
      <p className="text-xs text-text-muted">
        {t('settings.backup.description')}
      </p>

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={handleExport}>
          <Download size={15} aria-hidden="true" />
          {t('settings.backup.export')}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
          <Upload size={15} aria-hidden="true" />
          {t('settings.backup.restore')}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          aria-label={t('settings.backup.fileLabel')}
          onChange={handleFileChosen}
          className="hidden"
        />
      </div>

      {status.kind === 'exported' && (
        <p role="status" className="text-xs text-text-secondary">
          {t('settings.backup.exported')}
        </p>
      )}
      {status.kind === 'restored' && (
        <div role="status" className="flex flex-col items-start gap-2 text-xs text-text-secondary">
          {t('settings.backup.restored')}
          <Button size="sm" onClick={() => window.location.reload()}>
            <RefreshCw size={15} aria-hidden="true" />
            {t('common.reloadPage')}
          </Button>
        </div>
      )}
      {status.kind === 'error' && (
        <p role="alert" className="text-xs font-medium text-red-500">
          {t(status.messageKey)}
        </p>
      )}
    </div>
  )
}
