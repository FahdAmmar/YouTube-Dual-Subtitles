import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { useI18n } from '@/hooks/useI18n'
import {
  GLOSSARY_WRITE_FAILED_EVENT,
  MAX_GLOSSARY_ENTRIES,
  type GlossaryWriteFailure,
} from '@/lib/utils/glossaryStore'

/**
 * Says so when a change to the vocabulary could not be saved, so the learner never believes a word is kept when it is not.
 * It sits at the top of the screen: the notices at the bottom (a failed panel, an app update) must never cover it.
 */
export function StorageErrorToast() {
  const { t } = useI18n()
  const [reason, setReason] = useState<GlossaryWriteFailure | null>(null)

  useEffect(() => {
    const onFailed = (event: Event) => {
      const detail = (event as CustomEvent<{ reason?: GlossaryWriteFailure }>).detail
      setReason(detail?.reason === 'full' ? 'full' : 'storage')
    }
    window.addEventListener(GLOSSARY_WRITE_FAILED_EVENT, onFailed)
    return () => window.removeEventListener(GLOSSARY_WRITE_FAILED_EVENT, onFailed)
  }, [])

  if (!reason) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-60 flex justify-center px-4">
      <div
        role="alert"
        className="pointer-events-auto flex max-w-md flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-elevated px-4 py-3 text-sm shadow-elevated"
      >
        <span className="min-w-[14rem] flex-1 text-text-primary">
          {reason === 'full' ? t('app.storage.vocabularyFull', { count: MAX_GLOSSARY_ENTRIES }) : t('app.storage.saveFailed')}
        </span>
        <Button size="sm" variant="secondary" onClick={() => setReason(null)}>
          {t('common.ok')}
        </Button>
      </div>
    </div>
  )
}
