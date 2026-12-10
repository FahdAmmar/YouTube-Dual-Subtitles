import { m, AnimatePresence } from 'framer-motion'
import { X, Keyboard } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { IconButton } from '@/components/ui/IconButton'
import { useDialogFocusTrap } from '@/hooks/useDialogFocusTrap'
import { KEYBOARD_SHORTCUTS, type KeyboardShortcutCategory } from '@/constants/keyboardShortcuts'
import { useI18n } from '@/hooks/useI18n'
import type { MessageKey } from '@/lib/i18n/runtime'

interface KeyboardShortcutsPanelProps {
  isOpen: boolean
  onClose: () => void
}

// ترتيب عرض الفئات في اللوحة — KEYBOARD_SHORTCUTS نفسه يبقى مسطّحاً (لا
// علاقة لترتيب الفئات بمنطق المعالجة في useKeyboardShortcuts إطلاقاً)
const CATEGORY_ORDER: KeyboardShortcutCategory[] = ['playback', 'navigation', 'general']

const CATEGORY_LABEL_KEYS: Record<KeyboardShortcutCategory, MessageKey> = {
  playback: 'shortcuts.category.playback',
  navigation: 'shortcuts.category.navigation',
  general: 'shortcuts.category.general',
}

// يُحسَب مرة واحدة فقط عند تحميل الوحدة (KEYBOARD_SHORTCUTS ثابتة تماماً
// ولا تتغيّر أثناء التشغيل) بدل إعادة التجميع في كل مرة تُفتَح فيها اللوحة
const GROUPED_SHORTCUTS = CATEGORY_ORDER.map((category) => ({
  category,
  shortcuts: KEYBOARD_SHORTCUTS.filter((shortcut) => shortcut.category === category),
}))

/**
 * لوحة مرجعية بسيطة تسرد كل اختصارات لوحة المفاتيح الخاصة بالفيديو —
 * تحلّ مشكلة قابلية الاكتشاف (لا توجد أي طريقة أخرى لمعرفة هذه
 * الاختصارات داخل الواجهة). القائمة مصدرها KEYBOARD_SHORTCUTS مباشرة
 * (نفس المصدر الذي يعالج به useKeyboardShortcuts الضغطات الفعلية)، فلا
 * يوجد أي احتمال لتعارض بين ما يُعرَض هنا وما يعمل فعلياً. مُجمَّعة بصرياً
 * حسب الفئة (تشغيل / تنقّل وتكرار / عام) بدل قائمة مسطّحة واحدة طويلة —
 * مع نمو عدد الاختصارات، القائمة المسطّحة تصبح أصعب مسحاً بالعين. محتوى
 * ثابت بالكامل بلا حالة داخلية، فلا حاجة لتحميلها كسولاً (بخلاف SettingsPanel الأثقل)
 */
export function KeyboardShortcutsPanel({ isOpen, onClose }: KeyboardShortcutsPanelProps) {
  const { t } = useI18n()
  const dialogRef = useDialogFocusTrap(isOpen, onClose)

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/50"
            aria-hidden="true"
          />
          <m.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: 'tween', duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-label={t('shortcuts.panel.title')}
            tabIndex={-1}
            className="fixed inset-0 z-50 m-auto h-fit max-h-[85vh] w-[calc(100%-1.5rem)] max-w-sm overflow-y-auto p-0 outline-hidden sm:max-w-md"
          >
            <Card className="flex flex-col gap-4 p-5 shadow-elevated">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
                  <Keyboard size={18} aria-hidden="true" />
                  {t('shortcuts.panel.title')}
                </h2>
                <IconButton aria-label={t('shortcuts.panel.close')} onClick={onClose}>
                  <X size={19} aria-hidden="true" />
                </IconButton>
              </div>

              <div className="flex flex-col gap-3">
                {GROUPED_SHORTCUTS.map(({ category, shortcuts }) => (
                  <div key={category} className="flex flex-col gap-0.5">
                    <h3 className="px-1.5 pb-0.5 font-mono text-xs font-medium text-text-muted">
                      {t(CATEGORY_LABEL_KEYS[category])}
                    </h3>
                    <ul className="flex flex-col gap-0.5">
                      {shortcuts.map((shortcut) => (
                        <li
                          key={shortcut.id}
                          className="flex items-center justify-between gap-3 rounded-md px-1.5 py-1.5 text-sm text-text-secondary"
                        >
                          <span>{t(shortcut.descriptionKey)}</span>
                          <kbd className="shrink-0 rounded-sm border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-xs text-text-primary">
                            {shortcut.displayKey}
                          </kbd>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Card>
          </m.div>
        </>
      )}
    </AnimatePresence>
  )
}
