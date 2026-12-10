import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Play, Pause, Maximize, Minimize, Gauge, PictureInPicture2 } from 'lucide-react'
import { usePlayerTime } from '@/hooks/usePlayerTime'
import { cn } from '@/lib/utils/cn'
import { formatPlaybackRate } from '@/lib/utils/formatPlaybackRate'
import { labelWithShortcut } from '@/constants/keyboardShortcuts'
import { VolumeControl } from './VolumeControl'
import type { AudioControlState } from '@/hooks/useAudioControls'
import { YT_PLAYER_STATE } from '@/types/youtube.types'
import type { YouTubePlayerState } from '@/types/youtube.types'
import { useI18n } from '@/hooks/useI18n'

interface VideoControlBarProps {
  playerState: YouTubePlayerState
  duration: number
  getCurrentTime: () => number
  onPlay: () => void
  onPause: () => void
  onSeek: (seconds: number) => void
  onToggleMute: () => void
  onSetVolume: (volume: number) => void
  /** Level, mute state and whether this device allows setting the level; owned by the player, not by this bar */
  audio: AudioControlState
  isFullscreen: boolean
  onToggleFullscreen: () => void
  playbackRate: number
  onSetPlaybackRate: (rate: number) => void
  qualityLevels: string[]
  currentQuality: string
  /** أزمنة بداية كل مقطع ترجمة (بالثواني) — تُرسم كعلامات كثافة صغيرة فوق شريط التقدّم */
  segmentStartTimes?: number[]
  /** Omit to hide the button (sources that can't use native PiP) */
  onTogglePictureInPicture?: () => void
  isPictureInPictureActive?: boolean
}

/** خيارات سرعة التشغيل القياسية المعروضة في القائمة — تطابق المجموعة الشائعة في يوتيوب نفسه */
const PLAYBACK_RATE_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

/** تحويل رمز جودة يوتيوب إلى نص مقروء */
function formatQuality(quality: string, autoLabel: string): string {
  const map: Record<string, string> = {
    highres: '4K+',
    hd2160: '4K',
    hd1080: '1080p',
    hd720: '720p',
    large: '480p',
    medium: '360p',
    small: '240p',
    tiny: '144p',
    auto: autoLabel,
  }
  return map[quality] ?? quality
}

/** تنسيق الثواني إلى "دقائق:ثواني" بالأرقام اللاتينية دوماً (معيار عالمي لعدادات الوقت) */
function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00'
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = Math.floor(totalSeconds % 60)
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

/**
 * شريط تحكم مخصص بالكامل يحل محل واجهة يوتيوب الافتراضية (controls: 0)
 *
 * ملاحظة أداء: هذا المكوّن يشترك في الوقت الحالي عبر usePlayerTime تماماً
 * كما تفعل لوحة الترجمة والنص المتزامن — فهو أحد المكوّنات القليلة التي
 * يُفترض أن تُعاد رسمها بمعدل عالٍ أثناء التشغيل (لتحريك شريط التقدّم)،
 * وهذا الاشتراك معزول هنا تماماً ولا يؤثر على بقية الشجرة (انظر usePlayerTime)
 *
 * زر السرعة هنا هو المكافئ المرئي/القابل للنقر لاختصارَي لوحة المفاتيح
 * c/x (انظر useKeyboardShortcuts في VideoStage) — إتاحة نفس القدرة
 * لمستخدمي الفأرة/اللمس بدل حصرها في اختصار غير مكتشَف بصرياً
 */
export function VideoControlBar({
  playerState,
  duration,
  getCurrentTime,
  onPlay,
  onPause,
  onSeek,
  onToggleMute,
  onSetVolume,
  audio,
  isFullscreen,
  onToggleFullscreen,
  playbackRate,
  onSetPlaybackRate,
  qualityLevels,
  currentQuality,
  segmentStartTimes,
  onTogglePictureInPicture,
  isPictureInPictureActive = false,
}: VideoControlBarProps) {
  const { t } = useI18n()
  const isPlaying = playerState === YT_PLAYER_STATE.PLAYING
  const currentTime = usePlayerTime(getCurrentTime)

  const [isRateMenuOpen, setIsRateMenuOpen] = useState(false)
  const rateMenuRef = useRef<HTMLDivElement>(null)

  // إغلاق قائمة السرعة عند النقر خارجها — نمط قياسي لأي قائمة منبثقة
  useEffect(() => {
    if (!isRateMenuOpen) return
    function handlePointerDownOutside(event: PointerEvent) {
      if (rateMenuRef.current && !rateMenuRef.current.contains(event.target as Node)) {
        setIsRateMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDownOutside)
    return () => document.removeEventListener('pointerdown', handlePointerDownOutside)
  }, [isRateMenuOpen])

  function handleSeekChange(event: ChangeEvent<HTMLInputElement>) {
    onSeek(Number(event.target.value))
  }

  function handleSelectRate(rate: number) {
    onSetPlaybackRate(rate)
    setIsRateMenuOpen(false)
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div className="flex flex-col gap-1.5 bg-linear-to-t from-black/90 via-black/70 to-transparent px-3 pb-2.5 pt-6">
      {/* شريط التقدّم — يعرض النسبة الحالية ويسمح بالقفز المباشر عبر السحب */}
      <div className="relative flex h-3 items-center">
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full rounded-full bg-console transition-[width] duration-100"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* علامات كثافة المقاطع: تُظهر بلمحة أين تتركّز المقاطع المترجمة
            على طول الفيديو، فتسهّل التنقّل السريع لمقطع معيّن بدل السحب
            العشوائي. insetInlineStart (وليس left) عمداً — يبقى صحيحاً في
            كلا اتجاهي الصفحة (RTL/LTR) بلا أي شرط إضافي. pointer-events-none
            لأنها طبقة معلوماتية بحتة فوق شريط تفاعلي بالفعل (input أدناه) */}
        {duration > 0 && segmentStartTimes && segmentStartTimes.length > 0 && (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {segmentStartTimes.map((start, index) => (
              <span
                key={index}
                className="absolute top-1/2 h-1.5 w-px -translate-y-1/2 bg-white/50"
                style={{ insetInlineStart: `${Math.min(100, Math.max(0, (start / duration) * 100))}%` }}
              />
            ))}
          </div>
        )}

        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={currentTime}
          onChange={handleSeekChange}
          aria-label={t('video.controls.position')}
          // A screen reader announces 1:05 / 12:30 instead of the raw number of seconds
          aria-valuetext={`${formatTime(currentTime)} / ${formatTime(duration)}`}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent accent-console opacity-70 transition-opacity hover:opacity-100 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-console"
        />
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={isPlaying ? onPause : onPlay}
          aria-label={isPlaying ? t('common.pause') : t('common.play')}
          title={labelWithShortcut(isPlaying ? t('common.pause') : t('common.play'), 'togglePlayPause')}
          className="touch-hit flex h-9 w-9 items-center justify-center rounded-sm text-white transition-[color,transform] duration-150 hover:text-console active:scale-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
        >
          {isPlaying ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>

        <span dir="ltr" className="font-mono text-xs tabular-nums text-white/80">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>

        <div className="flex flex-1 items-center justify-end gap-1.5">
          <VolumeControl
            volume={audio.volume}
            isMuted={audio.isMuted}
            canSetVolume={audio.canSetVolume}
            onToggleMute={onToggleMute}
            onSetVolume={onSetVolume}
          />

          <div ref={rateMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsRateMenuOpen((previous) => !previous)}
              aria-label={t('video.rate.current', { rate: formatPlaybackRate(playbackRate) })}
              aria-expanded={isRateMenuOpen}
              aria-haspopup="menu"
              className={cn(
                'touch-hit flex h-8 min-w-8 items-center justify-center gap-1 rounded-sm px-1.5 font-mono text-xs tabular-nums text-white transition-[color,transform] duration-150 hover:text-console active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console',
                playbackRate !== 1 && 'text-console',
              )}
            >
              <Gauge size={15} aria-hidden="true" />
              {formatPlaybackRate(playbackRate)}
            </button>

            {isRateMenuOpen && (
              <div
                role="menu"
                aria-label={t('video.rate.menu')}
                className="absolute bottom-full inset-e-0 z-10 mb-2 flex flex-col gap-0.5 rounded-md border border-white/10 bg-black/90 p-1 shadow-elevated backdrop-blur-xs"
              >
                {PLAYBACK_RATE_OPTIONS.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    role="menuitemradio"
                    aria-checked={rate === playbackRate}
                    onClick={() => handleSelectRate(rate)}
                    className={cn(
                      'rounded-sm px-3 py-1 text-start font-mono text-xs tabular-nums text-white/85 transition-colors hover:bg-white/10',
                      rate === playbackRate && 'text-console',
                    )}
                  >
                    {formatPlaybackRate(rate)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {qualityLevels.length > 0 && (
            // شارة معلوماتية فقط، وليست قائمة تفاعلية: يوتيوب أوقف رسمياً
            // دعم setPlaybackQuality وgetAvailableQualityLevels في IFrame
            // API (توثيق Google الرسمي، آخر تحديث أبريل 2026) — أي استدعاء
            // لـ setPlaybackQuality أصبح no-op بلا أي أثر فعلي على المشاهد.
            // إبقاء قائمة اختيار توحي بالتحكم كان سيكون مضلِّلاً: يوتيوب
            // يدير الجودة تلقائياً الآن بلا استثناء عبر IFrame، فهذه الشارة
            // تُخبر المستخدم بالواقع الحالي بدل عرض تحكّم لا يعمل فعلياً
            <span
              title={t('video.quality.autoTitle', { quality: formatQuality(currentQuality, t('common.auto')) })}
              className="hidden h-8 cursor-default items-center justify-center rounded-sm px-1.5 text-xs text-white/70 sm:flex"
            >
              {t('video.quality.auto')}
            </span>
          )}

          {onTogglePictureInPicture && (
            <button
              type="button"
              onClick={onTogglePictureInPicture}
              aria-label={isPictureInPictureActive ? t('video.pip.close') : t('video.pip.open')}
              aria-pressed={isPictureInPictureActive}
              title={t('video.pip.hint')}
              className={cn(
                'touch-hit flex h-8 min-w-8 items-center justify-center rounded-sm px-1.5 transition-[color,transform] duration-150 active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console',
                isPictureInPictureActive ? 'text-console' : 'text-white hover:text-console',
              )}
            >
              <PictureInPicture2 size={15} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? t('video.controls.exitFullscreen') : t('video.fullscreen')}
            title={labelWithShortcut(isFullscreen ? t('video.controls.exitFullscreen') : t('video.fullscreen'), 'fullscreen')}
            className="touch-hit flex h-9 w-9 items-center justify-center rounded-sm text-white transition-[color,transform] duration-150 hover:text-console active:scale-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
          >
            {isFullscreen ? (
              <Minimize size={16} aria-hidden="true" />
            ) : (
              <Maximize size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
