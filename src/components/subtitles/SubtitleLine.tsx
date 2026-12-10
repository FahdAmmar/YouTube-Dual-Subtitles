import { useRef, type RefObject } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { useDraggableOverlayPosition } from '@/hooks/useDraggableOverlayPosition'
import { cn } from '@/lib/utils/cn'
import type { LineOffset, SubtitleLine as SubtitleLineId } from '@/lib/subtitles/subtitleLayout'
import { ClickableWords } from './ClickableWords'
import { useI18n } from '@/hooks/useI18n'

/** The reference line is smaller and lighter so the language being learned stays the focus */
const LINE_STYLES: Record<SubtitleLineId, { fontScale: number; className: string; backdropClassName: string }> = {
  source: { fontScale: 0.85, className: 'px-3 py-0.5', backdropClassName: 'bg-black/45' },
  translation: { fontScale: 1, className: 'px-3.5 py-1.5 font-bold', backdropClassName: 'bg-black/65 shadow-elevated' },
}

/** Light outline that keeps text readable on a busy picture; the stronger one replaces the backdrop when it is off */
const TEXT_SHADOW_WITH_BACKDROP = '0 1px 3px rgb(0 0 0 / 0.85)'
const TEXT_SHADOW_NO_BACKDROP = '0 0 2px #000, 0 1px 4px #000, 0 0 10px rgb(0 0 0 / 0.85)'

interface SubtitleLineProps {
  line: SubtitleLineId
  text: string
  fontSize: number
  color: string
  lineHeight: number
  /** The "dark backdrop behind the text" setting; off falls back to a stronger text outline */
  showBackdrop: boolean
  maxWidthPercent: number
  offset: LineOffset
  onOffsetChange: (line: SubtitleLineId, offset: LineOffset) => void
  /** Drag bounds: the whole video stage */
  stageRef: RefObject<HTMLDivElement>
  /** When set, each word is a button that reports the clicked word */
  onWordClick?: (word: string) => void
}

/** One language line over the video: draggable on its own, double-click returns it to its default spot */
export function SubtitleLine({
  line,
  text,
  fontSize,
  color,
  lineHeight,
  showBackdrop,
  maxWidthPercent,
  offset,
  onOffsetChange,
  stageRef,
  onWordClick,
}: SubtitleLineProps) {
  const { t } = useI18n()
  const lineRef = useRef<HTMLDivElement>(null)
  const { transformPx, isDragging, onPointerDown, onDoubleClick, wasDragged } = useDraggableOverlayPosition(
    stageRef,
    lineRef,
    offset,
    (next) => onOffsetChange(line, next),
  )
  const style = LINE_STYLES[line]

  return (
    <div
      ref={lineRef}
      data-testid={`subtitle-line-${line}`}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      // Width cap lives here, where the reference width (the stage) is definite; on the <p> it would wrap early
      style={{ transform: `translate(${transformPx.x}px, ${transformPx.y}px)`, maxWidth: `${maxWidthPercent}%` }}
      title={t('subtitles.line.dragHint')}
      className={cn(
        'pointer-events-auto flex touch-none select-none flex-col items-center rounded-md ring-white/0 ring-offset-2 ring-offset-transparent transition-shadow hover:ring-2 hover:ring-white/25',
        isDragging ? 'cursor-grabbing' : 'cursor-grab',
      )}
    >
      <AnimatePresence mode="wait">
        <m.p
          key={text}
          dir="auto"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={cn('whitespace-pre-line rounded-md text-center', style.className, showBackdrop && style.backdropClassName)}
          style={{
            fontSize: `${fontSize * style.fontScale}px`,
            color,
            maxWidth: '100%',
            lineHeight,
            textShadow: showBackdrop ? TEXT_SHADOW_WITH_BACKDROP : TEXT_SHADOW_NO_BACKDROP,
          }}
        >
          {onWordClick ? (
            <ClickableWords text={text} onWordClick={(word) => !wasDragged() && onWordClick(word)} />
          ) : (
            text
          )}
        </m.p>
      </AnimatePresence>
    </div>
  )
}
