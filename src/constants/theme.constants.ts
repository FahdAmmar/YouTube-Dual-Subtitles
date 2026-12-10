import type { SubtitleDisplaySettings } from '@/types/theme.types'

/** مفاتيح التخزين المحلي (localStorage) — مجمّعة هنا لتفادي تكرار السلاسل النصية */
export const STORAGE_KEYS = {
  THEME: 'ydc:theme-preference',
  SUBTITLE_SETTINGS: 'ydc:subtitle-display-settings',
  SUBTITLE_LAYOUT: 'ydc:subtitle-layout',
  SIDEBAR_POSITION: 'ydc:sidebar-position',
  VIDEO_PROGRESS: 'ydc:video-progress',
  SYNC_OFFSETS: 'ydc:sync-offsets',
  WATCH_HISTORY: 'ydc:watch-history',
  GLOSSARY: 'ydc:glossary',
  SPEECH_VOICES: 'ydc:speech-voices',
  SPEECH_RATE: 'ydc:speech-rate',
  BOOKMARKS: 'ydc:bookmarks',
  LEARNING_STATS: 'ydc:learning-stats',
  SIDEBAR_WIDTH: 'dual-subtitles:sidebar-width',
  READING_PREFS: 'ydc:reading-prefs',
  ONLINE_LOOKUP: 'ydc:online-lookup',
  REVIEW_STATS: 'ydc:review-stats',
  TRACK_LANGUAGES: 'ydc:track-languages',
  HIGHLIGHT_SAVED_WORDS: 'ydc:highlight-saved-words',
  REVIEW_NEW_LIMIT: 'ydc:review-new-limit',
  ONBOARDING_DISMISSED: 'ydc:onboarding-dismissed',
  LANGUAGE: 'ydc:interface-language',
  AUDIO: 'ydc:audio',
} as const

/**
 * الإعدادات الافتراضية لعرض الترجمة عند أول استخدام للتطبيق
 *
 * تحديث: رُفعت القيم الافتراضية (كانتا 22/22 سابقاً) ليكون نص الترجمة
 * أكبر ووضوحاً منذ أول استخدام دون الحاجة لفتح لوحة الإعدادات يدوياً.
 * كلا الحجمين يبقيان قابلين للتعديل الكامل من قِبل المستخدم لاحقاً ضمن
 * النطاق [14px – 40px] المحدَّد في FontSizeControl
 */
export const DEFAULT_SUBTITLE_SETTINGS: SubtitleDisplaySettings = {
  trackA: {
    fontSize: 20,
    color: '#E8B44C', // أصفر الترجمة الكلاسيكي — لون المسار الأول (العربية)
  },
  trackB: {
    fontSize: 26,
    color: '#4FC7BE', // أزرق مخضر — لون المسار الثاني (لغة الفيديو الأجنبية)
  },
  showBackdrop: true,
  // يطابق عرض سطر الترجمة الأساسي (94%) قبل أن يصبح هذا الحقل قابلاً
  // للتعديل — فلا يتغيّر شكل أي واجهة موجودة لمستخدم لم يفتح الإعدادات بعد
  subtitleWidthPercent: 94,
  // يطابق قيمة leading-snug (1.375) المستخدمة سابقاً كصنف CSS ثابت
  subtitleLineHeight: 1.375,
  // Off by default: a fixed accent keeps the interface recognisable; the subtitle colors still change freely
  adaptiveAccent: false,
}
