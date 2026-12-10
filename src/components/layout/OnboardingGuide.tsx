import { useState } from 'react'
import { BookOpen, X } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useWatchHistoryEntries } from '@/hooks/useWatchHistory'
import { STORAGE_KEYS } from '@/constants/theme.constants'
import { YT_DLP_COMMAND } from '@/constants/subtitleHelp'
import { useI18n } from '@/hooks/useI18n'
import type { MessageKey } from '@/lib/i18n/runtime'

const STEPS: readonly { titleKey: MessageKey; bodyKey: MessageKey }[] = [
  {
    titleKey: 'app.onboarding.step1.title',
    bodyKey: 'app.onboarding.step1.body',
  },
  {
    titleKey: 'app.onboarding.step2.title',
    bodyKey: 'app.onboarding.step2.body',
  },
  {
    titleKey: 'app.onboarding.step3.title',
    bodyKey: 'app.onboarding.step3.body',
  },
]

/**
 * Home-screen help for a first visit. The app cannot fetch subtitles itself (it has no server), which is the
 * first thing a newcomer gets stuck on, so the guide says where to get a file. It stays hidden for anyone who
 * dismissed it or has already watched something, and a small button brings it back.
 */
export function OnboardingGuide() {
  const { t } = useI18n()
  const [isDismissed, setIsDismissed] = useLocalStorage<boolean>(STORAGE_KEYS.ONBOARDING_DISMISSED, false)
  const [isReopened, setIsReopened] = useState(false)
  const { entries } = useWatchHistoryEntries()

  const isVisible = isReopened || (!isDismissed && entries.length === 0)

  function dismiss() {
    setIsDismissed(true)
    setIsReopened(false)
  }

  if (!isVisible) {
    return (
      <div className="mt-6 flex justify-center">
        <button
          type="button"
          onClick={() => setIsReopened(true)}
          className="flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs text-text-secondary transition-colors hover:text-console focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
        >
          <BookOpen size={13} aria-hidden="true" />
          {t('app.onboarding.reopen')}
        </button>
      </div>
    )
  }

  return (
    <Card className="mt-6 flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-bold text-text-primary">{t('app.onboarding.heading')}</h2>
        <IconButton aria-label={t('app.onboarding.close')} onClick={dismiss}>
          <X size={17} aria-hidden="true" />
        </IconButton>
      </div>

      <ol className="flex flex-col gap-3">
        {STEPS.map((step, index) => (
          <li key={step.titleKey} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-console/15 font-mono text-xs font-semibold text-console"
            >
              {index + 1}
            </span>
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold text-text-primary">{t(step.titleKey)}</p>
              <p className="text-sm leading-relaxed text-text-secondary">{t(step.bodyKey)}</p>
            </div>
          </li>
        ))}
      </ol>

      <details className="rounded-md border border-border p-3 text-sm">
        <summary className="cursor-pointer font-medium text-text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console">
          {t('app.onboarding.howTitle')}
        </summary>
        <div className="mt-3 flex flex-col gap-2 leading-relaxed text-text-secondary">
          <p>{t('app.onboarding.how.privacy')}</p>
          <p>{t('app.onboarding.how.youtube')}</p>
          <code dir="ltr" className="block overflow-x-auto rounded-md bg-surface-elevated p-2 font-mono text-xs text-text-primary">
            {YT_DLP_COMMAND}
          </code>
          <p>{t('app.onboarding.how.movie')}</p>
          <p>{t('app.onboarding.how.second')}</p>
        </div>
      </details>

      <Button variant="secondary" size="sm" onClick={dismiss} className="w-fit">
        {t('app.onboarding.dismiss')}
      </Button>
    </Card>
  )
}
