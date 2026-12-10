import { cn } from '@/lib/utils/cn'
import { getLanguageLabel } from '@/constants/languages'
import type { ViewMode } from '@/types/theme.types'
import { useI18n } from '@/hooks/useI18n'
import type { InterfaceLanguage } from '@/lib/i18n/languages'
import type { MessageKey } from '@/lib/i18n/runtime'

interface ViewModeToggleProps {
  value: ViewMode
  onChange: (mode: ViewMode) => void
  /** Language codes of the two tracks; when given, the single-track options are named after the language */
  sourceLanguageCode?: string
  translationLanguageCode?: string
}

interface ModeOption {
  mode: ViewMode
  label: string
  /** Spoken name when the visible label is only a language code */
  ariaLabel?: string
}

function languageOption(
  mode: ViewMode,
  code: string | undefined,
  fallbackLabel: string,
  language: InterfaceLanguage,
  t: (key: MessageKey, params?: Record<string, string | number>) => string,
): ModeOption {
  if (!code) return { mode, label: fallbackLabel }
  const name = getLanguageLabel(code, language) ?? code.toUpperCase()
  return { mode, label: code.toUpperCase(), ariaLabel: t('console.viewMode.showOnly', { language: name }) }
}

/**
 * Segmented control for what the subtitles show: one language only, both, or recall (source visible, translation
 * hidden until revealed). Drives both the on-video subtitles and the synced transcript list.
 */
export function ViewModeToggle({ value, onChange, sourceLanguageCode, translationLanguageCode }: ViewModeToggleProps) {
  const { t, language } = useI18n()
  const options: ModeOption[] = [
    languageOption('source', sourceLanguageCode, t('console.viewMode.source'), language, t),
    languageOption('translation', translationLanguageCode, t('console.viewMode.translation'), language, t),
    { mode: 'both', label: t('console.viewMode.all') },
    { mode: 'recall', label: t('subtitles.viewMode.recallBadge') },
  ]

  return (
    <div role="radiogroup" aria-label={t('console.viewMode.groupLabel')} className="flex flex-wrap gap-1.5">
      {options.map(({ mode, label, ariaLabel }) => {
        const isActive = value === mode
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={ariaLabel}
            onClick={() => onChange(mode)}
            className={cn(
              'rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors',
              'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console',
              isActive
                ? 'border-console bg-console/10 text-text-primary'
                : 'border-border text-text-secondary hover:border-text-secondary hover:text-text-primary',
            )}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
