import { Languages } from 'lucide-react'
import { useI18n } from '@/hooks/useI18n'
import { INTERFACE_LANGUAGES, getInterfaceLanguageInfo } from '@/lib/i18n/languages'
import { cn } from '@/lib/utils/cn'

interface LanguageSwitcherProps {
  /** `toggle`: one compact button offering the other language (header). `segmented`: both languages side by side (settings) */
  variant?: 'toggle' | 'segmented'
  className?: string
}

/**
 * Switches the language of the interface itself. Each language is named in its own script and carries its own
 * `lang`, so a user who cannot read the current interface can still find their language and a screen reader
 * pronounces the name correctly. This is not the subtitle, learning or speech language: those are separate settings.
 */
export function LanguageSwitcher({ variant = 'toggle', className }: LanguageSwitcherProps) {
  const { language, t, setLanguage } = useI18n()

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label={t('language.switcher.label')}
        className={cn('inline-flex w-fit rounded-md border border-border bg-surface p-0.5', className)}
      >
        {INTERFACE_LANGUAGES.map((info) => {
          const isActive = info.code === language
          return (
            <button
              key={info.code}
              type="button"
              lang={info.code}
              aria-pressed={isActive}
              onClick={() => void setLanguage(info.code)}
              className={cn(
                'touch-hit h-8 min-w-20 rounded-sm px-3 text-sm font-medium transition-colors duration-150',
                'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console',
                isActive ? 'bg-console text-white' : 'text-text-secondary hover:bg-surface-elevated hover:text-text-primary',
              )}
            >
              {info.nativeLabel}
            </button>
          )
        })}
      </div>
    )
  }

  const target = getInterfaceLanguageInfo(language === 'ar' ? 'en' : 'ar')
  return (
    <button
      type="button"
      lang={target.code}
      title={t('language.switcher.label')}
      onClick={() => void setLanguage(target.code)}
      className={cn(
        'touch-hit inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-text-secondary',
        'transition-[color,background-color,transform] duration-150 hover:bg-surface-elevated hover:text-text-primary active:scale-[0.96]',
        'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console',
        className,
      )}
    >
      <Languages size={16} aria-hidden="true" />
      {target.nativeLabel}
    </button>
  )
}
