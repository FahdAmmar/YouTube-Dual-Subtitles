import type { arFormat } from '../ar/format'

export const enFormat: Record<keyof typeof arFormat, string> = {
  'format.bytes.none': '0 B',
  'format.bytes.b': '{value} B',
  'format.bytes.kb': '{value} KB',
  'format.bytes.mb': '{value} MB',
  'format.duration.lessThanMinute': 'Less than a minute',
  'format.duration.minutes': '{minutes} min',
  'format.duration.hours': '{hours} h',
  'format.duration.hoursMinutes': '{hours} h {minutes} min',
  'format.now': 'Just now',
  'format.interval.tenMinutes': '10 min',
  'format.interval.oneDay': '1 day',
  'format.interval.days': '{count} days',
  'format.interval.daysMany': '{count} days',
}
