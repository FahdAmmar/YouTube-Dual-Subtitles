import type { InterfaceLanguage } from '@/lib/i18n/languages'
/**
 * قائمة اللغات المدعومة في التطبيق
 *
 * تصميم هذا الملف كمصفوفة بيانات منفصلة (وليس Enum أو قيم مبعثرة في الكود)
 * يحقق متطلب "بنية مرنة لدعم إضافة لغات جديدة بسهولة مستقبلاً": لإضافة لغة
 * جديدة، يكفي إضافة عنصر واحد هنا دون لمس أي مكوّن آخر في التطبيق.
 */

export interface LanguageOption {
  /** رمز اللغة وفق ISO 639-1 */
  code: string
  /** الاسم المعروض بالعربية */
  labelAr: string
  /** The name shown in the English interface */
  labelEn: string
  /** الاسم المعروض بلغته الأصلية (مفيد عند البحث عن اللغة في القائمة) */
  labelNative: string
  /** اتجاه الكتابة الافتراضي لهذه اللغة */
  direction: 'ltr' | 'rtl'
  /** جملة قصيرة تُنطق عند "تجربة الصوت" في الإعدادات */
  speechSample: string
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: 'ar', labelAr: 'العربية', labelEn: 'Arabic', labelNative: 'العربية', direction: 'rtl', speechSample: 'مرحباً، كيف حالك؟' },
  { code: 'en', labelAr: 'الإنجليزية', labelEn: 'English', labelNative: 'English', direction: 'ltr', speechSample: 'Hello, how are you?' },
  { code: 'fr', labelAr: 'الفرنسية', labelEn: 'French', labelNative: 'Français', direction: 'ltr', speechSample: 'Bonjour, comment allez-vous ?' },
  { code: 'es', labelAr: 'الإسبانية', labelEn: 'Spanish', labelNative: 'Español', direction: 'ltr', speechSample: 'Hola, ¿cómo estás?' },
  { code: 'de', labelAr: 'الألمانية', labelEn: 'German', labelNative: 'Deutsch', direction: 'ltr', speechSample: 'Hallo, wie geht es dir?' },
  { code: 'it', labelAr: 'الإيطالية', labelEn: 'Italian', labelNative: 'Italiano', direction: 'ltr', speechSample: 'Ciao, come stai?' },
  { code: 'pt', labelAr: 'البرتغالية', labelEn: 'Portuguese', labelNative: 'Português', direction: 'ltr', speechSample: 'Olá, como você está?' },
  { code: 'tr', labelAr: 'التركية', labelEn: 'Turkish', labelNative: 'Türkçe', direction: 'ltr', speechSample: 'Merhaba, nasılsın?' },
  { code: 'fa', labelAr: 'الفارسية', labelEn: 'Persian', labelNative: 'فارسی', direction: 'rtl', speechSample: 'سلام، حال شما چطور است؟' },
  { code: 'ur', labelAr: 'الأردية', labelEn: 'Urdu', labelNative: 'اردو', direction: 'rtl', speechSample: 'ہیلو، آپ کیسے ہیں؟' },
  { code: 'he', labelAr: 'العبرية', labelEn: 'Hebrew', labelNative: 'עברית', direction: 'rtl', speechSample: 'שלום, מה שלומך?' },
  { code: 'ru', labelAr: 'الروسية', labelEn: 'Russian', labelNative: 'Русский', direction: 'ltr', speechSample: 'Здравствуйте, как дела?' },
  { code: 'zh', labelAr: 'الصينية', labelEn: 'Chinese', labelNative: '中文', direction: 'ltr', speechSample: '你好，你好吗？' },
  { code: 'ja', labelAr: 'اليابانية', labelEn: 'Japanese', labelNative: '日本語', direction: 'ltr', speechSample: 'こんにちは、お元気ですか？' },
  { code: 'ko', labelAr: 'الكورية', labelEn: 'Korean', labelNative: '한국어', direction: 'ltr', speechSample: '안녕하세요, 잘 지내세요?' },
  { code: 'hi', labelAr: 'الهندية', labelEn: 'Hindi', labelNative: 'हिन्दी', direction: 'ltr', speechSample: 'नमस्ते, आप कैसे हैं?' },
  { code: 'id', labelAr: 'الإندونيسية', labelEn: 'Indonesian', labelNative: 'Bahasa Indonesia', direction: 'ltr', speechSample: 'Halo, apa kabar?' },
  { code: 'nl', labelAr: 'الهولندية', labelEn: 'Dutch', labelNative: 'Nederlands', direction: 'ltr', speechSample: 'Hallo, hoe gaat het?' },
] as const

/** The language's name in the interface language, or undefined for a code that is not supported */
export function getLanguageLabel(code: string, interfaceLanguage: InterfaceLanguage): string | undefined {
  const language = getLanguageByCode(code)
  if (!language) return undefined
  return interfaceLanguage === 'ar' ? language.labelAr : language.labelEn
}

/** دالة مساعدة للبحث السريع عن بيانات لغة عبر رمزها */
export function getLanguageByCode(code: string): LanguageOption | undefined {
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code)
}
