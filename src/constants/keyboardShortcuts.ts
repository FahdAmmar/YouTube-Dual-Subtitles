import type { MessageKey } from '@/lib/i18n/runtime'
export interface KeyboardShortcutHandlers {
  onTogglePlayPause: () => void
  onSpeedUp: () => void
  onSlowDown: () => void
  onToggleFullscreen: () => void
  onResetSpeed: () => void
  onPrevScene: () => void
  onNextScene: () => void
  onVolumeUp: () => void
  onVolumeDown: () => void
  /** Mute or unmute — shortcut "m" */
  onToggleMute?: () => void
  /** إعادة تشغيل المقطع الحالي من بدايته — اختصار "0" */
  onRestartScene: () => void
  /** تكرار المقطع الحالي N مرات — اختصارات "1"/"2"/"3" */
  onRepeatScene: (totalLoops: number) => void
  /** إظهار/إخفاء لوحة اختصارات لوحة المفاتيح — اختصار "؟" */
  onShowHelp: () => void
  /** التركيز على حقل البحث داخل النص المفرَّغ — اختصار "/" */
  onFocusSearch: () => void
  /** كشف/إخفاء ترجمة المقطع الحالي في وضع الاستدعاء (RECALL) — اختصار "r" */
  onToggleTranslationReveal: () => void
  /** إضافة/إزالة المقطع الجاري تشغيله من المفضلة — اختصار "b" */
  onToggleBookmark: () => void
  /** فتح/إغلاق وضع القراءة (نص متزامن بلا فيديو) — اختصار "t" */
  onToggleReadingMode?: () => void
}

/** فئات العرض في لوحة المساعدة فقط — لا علاقة لها بالمعالجة الفعلية في useKeyboardShortcuts، فقط لتجميع القائمة بصرياً بدل قائمة مسطّحة واحدة طويلة */
export type KeyboardShortcutCategory = 'playback' | 'navigation' | 'general'

/** Stable identifier of a shortcut: what code refers to, never the translated description */
export type KeyboardShortcutId =
  | 'togglePlayPause'
  | 'prevScene'
  | 'nextScene'
  | 'volumeUp'
  | 'volumeDown'
  | 'toggleMute'
  | 'speedUp'
  | 'slowDown'
  | 'resetSpeed'
  | 'fullscreen'
  | 'restartScene'
  | 'repeat2'
  | 'repeat3'
  | 'repeat4'
  | 'help'
  | 'focusSearch'
  | 'translationReveal'
  | 'bookmark'
  | 'readingMode'

export interface KeyboardShortcutDefinition {
  id: KeyboardShortcutId
  /** كل صيغ event.key التي تُفعّل هذا الاختصار (حالة كبيرة/صغيرة، أسماء بديلة كـ "Spacebar") */
  matchKeys: string[]
  /** رمز واحد يُعرض للمستخدم في لوحة المساعدة (بصرف النظر عن عدد matchKeys) */
  displayKey: string
  /** Message key of the description shown in the shortcuts panel and in tooltips */
  descriptionKey: MessageKey
  category: KeyboardShortcutCategory
  /** الإجراء الفعلي عند الضغط — دالة صغيرة تُحدّد أي معالج تستدعي وبأي وسائط (مهم لـ onRepeatScene التي تُستدعى بوسيط مختلف لكل مفتاح) */
  action: (handlers: KeyboardShortcutHandlers) => void
}

/**
 * مصدر الحقيقة الوحيد لكل اختصارات لوحة المفاتيح الخاصة بالفيديو: يُستخدم
 * مباشرة من useKeyboardShortcuts لمعالجة الضغطات الفعلية، ومن
 * KeyboardShortcutsPanel لعرضها في لوحة المساعدة — بدل نسختين منفصلتين
 * (منطق + عرض) كان يجب مزامنتهما يدوياً عند أي تعديل مستقبلي
 */
export const KEYBOARD_SHORTCUTS: KeyboardShortcutDefinition[] = [
  {
    id: 'togglePlayPause',
    matchKeys: [' ', 'Spacebar'],
    displayKey: 'Space',
    descriptionKey: 'shortcuts.togglePlayPause',
    category: 'playback',
    action: (h) => h.onTogglePlayPause(),
  },
  {
    id: 'prevScene',
    matchKeys: ['ArrowLeft'],
    displayKey: '←',
    descriptionKey: 'shortcuts.prevScene',
    category: 'navigation',
    action: (h) => h.onPrevScene(),
  },
  {
    id: 'nextScene',
    matchKeys: ['ArrowRight'],
    displayKey: '→',
    descriptionKey: 'shortcuts.nextScene',
    category: 'navigation',
    action: (h) => h.onNextScene(),
  },
  {
    id: 'volumeUp',
    matchKeys: ['ArrowUp'],
    displayKey: '↑',
    descriptionKey: 'shortcuts.volumeUp',
    category: 'playback',
    action: (h) => h.onVolumeUp(),
  },
  {
    id: 'volumeDown',
    matchKeys: ['ArrowDown'],
    displayKey: '↓',
    descriptionKey: 'shortcuts.volumeDown',
    category: 'playback',
    action: (h) => h.onVolumeDown(),
  },
  {
    id: 'toggleMute',
    matchKeys: ['m', 'M'],
    displayKey: 'M',
    descriptionKey: 'shortcuts.toggleMute',
    category: 'playback',
    action: (h) => h.onToggleMute?.(),
  },
  {
    id: 'speedUp',
    matchKeys: ['c', 'C'],
    displayKey: 'C',
    descriptionKey: 'shortcuts.speedUp',
    category: 'playback',
    action: (h) => h.onSpeedUp(),
  },
  {
    id: 'slowDown',
    matchKeys: ['x', 'X'],
    displayKey: 'X',
    descriptionKey: 'shortcuts.slowDown',
    category: 'playback',
    action: (h) => h.onSlowDown(),
  },
  {
    id: 'resetSpeed',
    matchKeys: ['z', 'Z'],
    displayKey: 'Z',
    descriptionKey: 'shortcuts.resetSpeed',
    category: 'playback',
    action: (h) => h.onResetSpeed(),
  },
  {
    id: 'fullscreen',
    matchKeys: ['f', 'F'],
    displayKey: 'F',
    descriptionKey: 'shortcuts.fullscreen',
    category: 'playback',
    action: (h) => h.onToggleFullscreen(),
  },
  {
    id: 'restartScene',
    matchKeys: ['0'],
    displayKey: '0',
    descriptionKey: 'shortcuts.restartScene',
    category: 'navigation',
    action: (h) => h.onRestartScene(),
  },
  {
    id: 'repeat2',
    matchKeys: ['1'],
    displayKey: '1',
    descriptionKey: 'shortcuts.repeat2',
    category: 'navigation',
    action: (h) => h.onRepeatScene(2),
  },
  {
    id: 'repeat3',
    matchKeys: ['2'],
    displayKey: '2',
    descriptionKey: 'shortcuts.repeat3',
    category: 'navigation',
    action: (h) => h.onRepeatScene(3),
  },
  {
    id: 'repeat4',
    matchKeys: ['3'],
    displayKey: '3',
    descriptionKey: 'shortcuts.repeat4',
    category: 'navigation',
    action: (h) => h.onRepeatScene(4),
  },
  {
    id: 'help',
    matchKeys: ['?'],
    displayKey: '?',
    descriptionKey: 'shortcuts.help',
    category: 'general',
    action: (h) => h.onShowHelp(),
  },
  {
    id: 'focusSearch',
    matchKeys: ['/'],
    displayKey: '/',
    descriptionKey: 'shortcuts.focusSearch',
    category: 'general',
    action: (h) => h.onFocusSearch(),
  },
  {
    id: 'translationReveal',
    matchKeys: ['r', 'R'],
    displayKey: 'R',
    descriptionKey: 'shortcuts.translationReveal',
    category: 'general',
    action: (h) => h.onToggleTranslationReveal(),
  },
  {
    id: 'bookmark',
    matchKeys: ['b', 'B'],
    displayKey: 'B',
    descriptionKey: 'shortcuts.bookmark',
    category: 'general',
    action: (h) => h.onToggleBookmark(),
  },
  {
    id: 'readingMode',
    matchKeys: ['t', 'T'],
    displayKey: 'T',
    descriptionKey: 'shortcuts.readingMode',
    category: 'general',
    action: (h) => h.onToggleReadingMode?.(),
  },
]

/** A tooltip text: the action's label followed by its key, taken from the same table the keyboard handler uses */
export function labelWithShortcut(label: string, shortcutId: KeyboardShortcutId): string {
  const shortcut = KEYBOARD_SHORTCUTS.find((candidate) => candidate.id === shortcutId)
  return shortcut ? `${label} (${shortcut.displayKey})` : label
}
