import { useEffect, useId, useRef, useState, type ChangeEvent, type CSSProperties, type KeyboardEvent } from 'react'
import { Volume1, Volume2, VolumeX } from 'lucide-react'
import { useI18n } from '@/hooks/useI18n'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { labelWithShortcut } from '@/constants/keyboardShortcuts'

interface VolumeControlProps {
  volume: number
  isMuted: boolean
  /** False on devices where the page cannot set the level (iOS): only the mute button is shown */
  canSetVolume: boolean
  onToggleMute: () => void
  onSetVolume: (volume: number) => void
}

/** From this width the slider sits in the bar; below it the slider moves into a popover so the bar is not crowded */
const INLINE_SLIDER_QUERY = '(min-width: 640px)'

const BUTTON_CLASS =
  'touch-hit flex h-9 w-9 items-center justify-center rounded-sm text-white transition-[color,transform] duration-150 hover:text-console active:scale-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console'

/**
 * Volume and mute for the video control bar. The state comes from the player (it is not kept here), so the slider
 * always shows what the player does, also after the keyboard shortcuts or a failed request changed it.
 */
export function VolumeControl({ volume, isMuted, canSetVolume, onToggleMute, onSetVolume }: VolumeControlProps) {
  const { t, dir } = useI18n()
  const isInline = useMediaQuery(INLINE_SLIDER_QUERY)
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const hintId = useId()

  const isPopover = canSetVolume && !isInline
  const isPopoverOpen = isPopover && isOpen
  const isSilent = isMuted || volume === 0
  const Icon = isSilent ? VolumeX : volume < 40 ? Volume1 : Volume2
  const muteLabel = isMuted ? t('video.volume.unmute') : t('video.volume.mute')
  const shownVolume = isMuted ? 0 : volume
  const readout = isMuted ? t('video.volume.muted') : t('video.volume.value', { value: volume })

  // Close the popover on a press anywhere outside of it, as the playback speed menu does
  useEffect(() => {
    if (!isPopoverOpen) return
    function handlePointerDownOutside(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDownOutside)
    return () => document.removeEventListener('pointerdown', handlePointerDownOutside)
  }, [isPopoverOpen])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && isPopoverOpen) {
      event.stopPropagation()
      setIsOpen(false)
      triggerRef.current?.focus()
    }
  }

  function handleSliderChange(event: ChangeEvent<HTMLInputElement>) {
    onSetVolume(Number(event.target.value))
  }

  const sliderStyle = {
    '--progress': `${shownVolume}%`,
    '--fill-direction': dir === 'rtl' ? 'to left' : 'to right',
  } as CSSProperties

  const slider = (
    <input
      type="range"
      min={0}
      max={100}
      step={1}
      value={shownVolume}
      onChange={handleSliderChange}
      aria-label={t('video.volume.label')}
      aria-valuetext={readout}
      style={sliderStyle}
      className="volume-range w-full"
    />
  )

  const readoutText = isMuted ? (
    <span>{readout}</span>
  ) : (
    <span dir="ltr">{readout}</span>
  )

  // Devices that only allow the hardware buttons: a mute button, and the reason in its description
  if (!canSetVolume) {
    return (
      <div className="flex items-center">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muteLabel}
          aria-describedby={hintId}
          title={t('video.volume.deviceControlled')}
          className={BUTTON_CLASS}
        >
          <Icon size={17} aria-hidden="true" />
        </button>
        <span id={hintId} className="sr-only">
          {t('video.volume.deviceControlled')}
        </span>
      </div>
    )
  }

  if (isPopover) {
    return (
      <div ref={rootRef} onKeyDown={handleKeyDown} className="relative">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsOpen((previous) => !previous)}
          aria-label={t('video.volume.open')}
          aria-expanded={isPopoverOpen}
          aria-controls={isPopoverOpen ? panelId : undefined}
          className={BUTTON_CLASS}
        >
          <Icon size={17} aria-hidden="true" />
        </button>

        {isPopoverOpen && (
          <div
            id={panelId}
            role="group"
            aria-label={t('video.volume.label')}
            className="absolute bottom-full inset-e-0 z-10 mb-2 flex items-center gap-2 rounded-md border border-white/10 bg-black/90 p-1.5 shadow-elevated backdrop-blur-xs"
          >
            <button type="button" onClick={onToggleMute} aria-label={muteLabel} className={BUTTON_CLASS}>
              <Icon size={17} aria-hidden="true" />
            </button>
            <div className="flex h-11 w-32 items-center">{slider}</div>
            <span className="min-w-10 text-end font-mono text-xs tabular-nums text-white/80">{readoutText}</span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muteLabel}
        title={labelWithShortcut(muteLabel, 'toggleMute')}
        className={BUTTON_CLASS}
      >
        <Icon size={17} aria-hidden="true" />
      </button>
      <div className="flex w-20 items-center lg:w-24">{slider}</div>
      <span className="hidden min-w-10 text-end font-mono text-xs tabular-nums text-white/80 md:inline">{readoutText}</span>
    </div>
  )
}
