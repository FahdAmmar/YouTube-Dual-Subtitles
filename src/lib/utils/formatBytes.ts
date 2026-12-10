import { translate } from '@/lib/i18n/runtime'
/** تنسيق عدد بايتات إلى نص مقروء بأقرب وحدة مناسبة (بايت/كيلوبايت/ميغابايت) */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return translate('format.bytes.none')
  if (bytes < 1024) return translate('format.bytes.b', { value: Math.round(bytes) })
  const kb = bytes / 1024
  if (kb < 1024) return translate('format.bytes.kb', { value: kb.toFixed(kb < 10 ? 1 : 0) })
  return translate('format.bytes.mb', { value: (kb / 1024).toFixed(1) })
}
