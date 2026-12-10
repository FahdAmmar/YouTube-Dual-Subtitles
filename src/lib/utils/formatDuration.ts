import { translate } from '@/lib/i18n/runtime'
const SECONDS_PER_MINUTE = 60
const MINUTES_PER_HOUR = 60

/** Compact Arabic duration for dashboards: "أقل من دقيقة", "12 د", "1 س 15 د" */
export function formatDuration(totalSeconds: number): string {
  if (totalSeconds > 0 && totalSeconds < SECONDS_PER_MINUTE) return translate('format.duration.lessThanMinute')

  const totalMinutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE)
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR)
  const minutes = totalMinutes % MINUTES_PER_HOUR

  if (hours === 0) return translate('format.duration.minutes', { minutes })
  return minutes === 0
    ? translate('format.duration.hours', { hours })
    : translate('format.duration.hoursMinutes', { hours, minutes })
}
