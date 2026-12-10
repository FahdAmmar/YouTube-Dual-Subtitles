import { AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, Languages } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { nextPlacement, type SubtitlePlacement } from '@/lib/subtitles/subtitleLayout'
import type { SubtitleTrackState } from '@/types/subtitle.types'
import type { ViewMode } from '@/types/theme.types'
import { useI18n } from '@/hooks/useI18n'
import type { MessageKey } from '@/lib/i18n/runtime'

const PLACEMENT_LABEL_KEYS: Record<SubtitlePlacement, MessageKey> = {
  bottom: 'subtitles.placement.bottom',
  middle: 'subtitles.placement.middle',
  top: 'subtitles.placement.top',
}

const PLACEMENT_ICONS: Record<SubtitlePlacement, typeof AlignVerticalJustifyEnd> = {
  bottom: AlignVerticalJustifyEnd,
  middle: AlignVerticalJustifyCenter,
  top: AlignVerticalJustifyStart,
}

const BUTTON_CLASSES =
  'flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-sm px-2 text-white transition-[color,transform] duration-150 hover:text-console active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console'

/** Short badge text and a spoken description of what the language button currently shows */
function describeViewMode(
  viewMode: ViewMode,
  source: SubtitleTrackState,
  translation: SubtitleTrackState,
  t: (key: MessageKey, params?: Record<string, string | number>) => string,
) {
  const sourceCode = source.languageCode.toUpperCase()
  const translationCode = translation.languageCode.toUpperCase()
  switch (viewMode) {
    case 'source':
      return { badge: sourceCode, spoken: t('subtitles.viewMode.only', { language: source.languageLabel }) }
    case 'translation':
      return { badge: translationCode, spoken: t('subtitles.viewMode.only', { language: translation.languageLabel }) }
    case 'recall':
      return { badge: t('subtitles.viewMode.recallBadge'), spoken: t('subtitles.viewMode.recall') }
    case 'both':
      return { badge: `${sourceCode}+${translationCode}`, spoken: t('subtitles.viewMode.both', { source: source.languageLabel, translation: translation.languageLabel }) }
  }
}

interface SubtitleQuickControlsProps {
  viewMode: ViewMode
  onCycleViewMode: () => void
  sourceTrack: SubtitleTrackState
  translationTrack: SubtitleTrackState
  placement: SubtitlePlacement
  onCyclePlacement: () => void
}

/**
 * Two one-tap buttons on the video: which language(s) to show, and which region the subtitles sit in.
 * Cycling buttons (not menus) keep them reachable by touch and keyboard, and the placement button doubles as
 * the non-drag alternative for moving subtitles.
 */
export function SubtitleQuickControls({
  viewMode,
  onCycleViewMode,
  sourceTrack,
  translationTrack,
  placement,
  onCyclePlacement,
}: SubtitleQuickControlsProps) {
  const { t } = useI18n()
  const { badge, spoken } = describeViewMode(viewMode, sourceTrack, translationTrack, t)
  const PlacementIcon = PLACEMENT_ICONS[placement]

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onCycleViewMode}
        aria-label={t('subtitles.viewMode.label', { mode: spoken })}
        title={t('subtitles.viewMode.hint')}
        className={cn(BUTTON_CLASSES, viewMode !== 'both' && 'text-console')}
      >
        <Languages size={15} aria-hidden="true" />
        <span className="font-mono text-xs font-medium" aria-hidden="true">
          {badge}
        </span>
      </button>

      <button
        type="button"
        onClick={onCyclePlacement}
        aria-label={t('subtitles.placement.label', {
          current: t(PLACEMENT_LABEL_KEYS[placement]),
          next: t(PLACEMENT_LABEL_KEYS[nextPlacement(placement)]),
        })}
        title={t('subtitles.placement.hint')}
        className={BUTTON_CLASSES}
      >
        <PlacementIcon size={15} aria-hidden="true" />
      </button>
    </div>
  )
}
