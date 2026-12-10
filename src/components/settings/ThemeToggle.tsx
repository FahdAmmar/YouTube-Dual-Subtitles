import { Sun, Moon } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import { useThemeContext } from '@/context/ThemeContext'
import { useI18n } from '@/hooks/useI18n'

/** زر تبديل السمة — يعرض الأيقونة المقابلة للسمة التي سيتحول إليها التطبيق عند النقر */
export function ThemeToggle() {
  const { t } = useI18n()
  const { resolvedTheme, toggleTheme } = useThemeContext()
  const isDark = resolvedTheme === 'dark'

  return (
    <IconButton
      onClick={toggleTheme}
      aria-label={isDark ? t('settings.theme.toLight') : t('settings.theme.toDark')}
    >
      {isDark ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
    </IconButton>
  )
}
