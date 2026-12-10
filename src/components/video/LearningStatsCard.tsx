import { useMemo, type ReactNode } from 'react'
import { Flame, Clock, BookMarked, Star, GraduationCap } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { formatDuration } from '@/lib/utils/formatDuration'
import { getLearningSummary, CHART_DAYS } from '@/lib/utils/learningSummary'
import { useI18n } from '@/hooks/useI18n'

interface StatTileProps {
  testId: string
  icon: ReactNode
  value: string
  label: string
}

function StatTile({ testId, icon, value, label }: StatTileProps) {
  return (
    <div data-testid={testId} className="flex flex-col items-center gap-1 rounded-md bg-surface-elevated px-2 py-3 text-center">
      <span className="text-console" aria-hidden="true">{icon}</span>
      <span className="font-mono text-lg font-semibold tabular-nums text-text-primary">{value}</span>
      <span className="text-xs text-text-muted">{label}</span>
    </div>
  )
}

/**
 * ملخص تعلّم محلي بالكامل: سلسلة الأيام المتتالية، وقت المشاهدة هذا الأسبوع،
 * والكلمات والجمل المحفوظة. لا يظهر لمن لم يبدأ بعد حتى لا تُزدحم الشاشة الرئيسية
 */
export function LearningStatsCard() {
  const { t, language } = useI18n()
  // Read once per visit: the home screen never changes the data it shows
  const summary = useMemo(() => getLearningSummary(), [])
  const weekdayFormatter = useMemo(() => new Intl.DateTimeFormat(language, { weekday: 'short' }), [language])
  if (!summary.hasData) return null

  const longestDay = Math.max(...summary.days.map((day) => day.seconds), 1)
  const chartLabel = t('video.stats.chartLabel', {
    days: CHART_DAYS,
    details: summary.days
      .map((day) => `${weekdayFormatter.format(day.date)} ${formatDuration(day.seconds)}`)
      .join(t('video.stats.separator')),
  })

  return (
    <Card className="mt-6 p-4">
      <h2 className="mb-3 text-xs font-medium text-text-muted">{t('video.stats.title')}</h2>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <StatTile testId="stat-streak" icon={<Flame size={16} />} value={String(summary.streak)} label={t('video.stats.streak')} />
        <StatTile testId="stat-week" icon={<Clock size={16} />} value={formatDuration(summary.weekSeconds)} label={t('video.stats.week')} />
        <StatTile testId="stat-words" icon={<BookMarked size={16} />} value={String(summary.wordCount)} label={t('video.stats.words')} />
        <StatTile
          testId="stat-reviews"
          icon={<GraduationCap size={16} />}
          value={`${summary.reviewsToday}/${summary.reviewGoal}`}
          label={t('video.stats.reviews')}
        />
        <StatTile testId="stat-bookmarks" icon={<Star size={16} />} value={String(summary.bookmarkCount)} label={t('video.stats.bookmarks')} />
      </div>

      <div role="img" aria-label={chartLabel} className="mt-4 flex h-20 items-end gap-1.5">
        {summary.days.map((day) => (
          <div key={day.dayKey} className="flex h-full flex-1 flex-col items-center justify-end gap-1" aria-hidden="true">
            <div
              className={day.seconds > 0 ? 'w-full rounded-sm bg-console' : 'w-full rounded-sm bg-border'}
              style={{ height: day.seconds > 0 ? `${Math.max((day.seconds / longestDay) * 100, 8)}%` : '4px' }}
            />
            <span className="text-xs text-text-muted">{weekdayFormatter.format(day.date)}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}
