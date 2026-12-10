import { useCallback, useMemo, useRef, useState } from 'react'
import { Play, Pause, FastForward, Rewind, Maximize, Minimize, RotateCcw, SkipBack, SkipForward, Volume2, Volume1, VolumeX, Repeat, AlertCircle, Star } from 'lucide-react'
import { YouTubePlayerView } from './YouTubePlayerView'
import { VimeoPlayerView } from './VimeoPlayerView'
import { LocalVideoPlayerView } from './LocalVideoPlayerView'
import { VideoTopBar } from './VideoTopBar'
import { VideoControlBar } from './VideoControlBar'
import { usePictureInPicture } from '@/hooks/usePictureInPicture'
import { SubtitleOverlay } from './SubtitleOverlay'
import { VideoWordCard } from './VideoWordCard'
import { SubtitleQuickControls } from '@/components/subtitles/SubtitleQuickControls'
import { useSubtitleLayout } from '@/hooks/useSubtitleLayout'
import { nextViewMode } from '@/lib/subtitles/visibleTracks'
import { PlaybackShortcutToast, type PlaybackShortcutFeedback } from './PlaybackShortcutToast'
import { useFullscreen } from '@/hooks/useFullscreen'
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts'
import { useMediaSession } from '@/hooks/useMediaSession'
import { DOUBLE_TAP_SEEK_SECONDS } from '@/lib/utils/touchGestures'
import { VideoGestureLayer } from './VideoGestureLayer'
import { useFocusRetention } from '@/hooks/useFocusRetention'
import { useSceneRepeat } from '@/hooks/useSceneRepeat'
import type { UseVideoPlayerResult } from '@/hooks/useVideoPlayer'
import { MIN_PLAYBACK_RATE, MAX_PLAYBACK_RATE } from '@/hooks/useYouTubePlayer'
import { formatPlaybackRate } from '@/lib/utils/formatPlaybackRate'
import type { SubtitleTrackState, WordSelection } from '@/types/subtitle.types'
import type { ViewMode } from '@/types/theme.types'
import type { PairedSlice } from '@/lib/subtitles/pairCues'
import { YT_PLAYER_STATE } from '@/types/youtube.types'
import { VOLUME_STEP, clampVolume } from '@/lib/audio/audioState'
import { useI18n } from '@/hooks/useI18n'

interface VideoStageProps {
  player: UseVideoPlayerResult
  sourceTrack: SubtitleTrackState
  translationTrack: SubtitleTrackState
  viewMode: ViewMode
  onChangeVideo: () => void
  onOpenShortcutsHelp: () => void
  onFocusSearch: () => void
  slices: PairedSlice[]
  revealedIndex: number | null
  onToggleReveal: () => void
  /** Bookmarks the segment playing now; true = added, false = removed, null = no segment is playing */
  onToggleActiveBookmark: () => boolean | null
  onToggleReadingMode?: () => void
  onViewModeChange: (mode: ViewMode) => void
  /** Reading mode docks the player small: drop the overlays and controls the reading dock replaces */
  isCompact?: boolean
}

let shortcutFeedbackIdCounter = 0

/**
 * "مسرح" الفيديو الكامل — يجمع في حاوية واحدة قابلة لملء الشاشة:
 * المشغّل نفسه، الشريط العلوي (عودة + شارة اللغة)، الترجمة المزدوجة
 * المُطبَّقة فوق الفيديو، وشريط التحكم المخصص أسفله. تجميع كل هذه الطبقات
 * ضمن عنصر واحد (بدل توزيعها في الشجرة) ضروري لأن Fullscreen API يعمل
 * على عنصر DOM واحد — يجب أن يشمل ملء الشاشة كل هذه الطبقات معاً
 *
 * يستضيف أيضاً اختصارات لوحة المفاتيح الخاصة بالفيديو (useKeyboardShortcuts)
 * لأنه المكان الطبيعي الوحيد الذي تتوفر فيه كل عناصر التحكم اللازمة معاً
 * (المشغّل، حالة ملء الشاشة) في مكوّن واحد
 */
export function VideoStage({
  player,
  sourceTrack,
  translationTrack,
  viewMode,
  onChangeVideo,
  onOpenShortcutsHelp,
  onFocusSearch,
  slices,
  revealedIndex,
  onToggleReveal,
  onToggleActiveBookmark,
  onToggleReadingMode,
  onViewModeChange,
  isCompact = false,
}: VideoStageProps) {
  const { t } = useI18n()
  const stageRef = useRef<HTMLDivElement>(null)
  const { layout, setLineOffset, cyclePlacement } = useSubtitleLayout()
  const [selectedWord, setSelectedWord] = useState<WordSelection | null>(null)
  const closeWordCard = useCallback(() => setSelectedWord(null), [])
  const { isFullscreen, toggleFullscreen } = useFullscreen(stageRef)
  const pictureInPicture = usePictureInPicture(
    player.renderTarget.type === 'local' ? player.renderTarget.videoRef : null,
    player.isReady,
  )
  const [shortcutFeedback, setShortcutFeedback] = useState<PlaybackShortcutFeedback | null>(null)
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const slicesRef = useRef(slices)
  slicesRef.current = slices
  // مرجع لآخر حالة للاعب — يسمح بالوصول لدوال player المستقرة دون
  // إعادة بناء callbacks عند كل إعادة رسم (player هو كائن جديد كل مرة)
  const playerRef = useRef(player)
  playerRef.current = player

  const isPlaying = player.playerState === YT_PLAYER_STATE.PLAYING

  // مصفوفة أزمنة بداية المقاطع فقط (بلا بقية بيانات PairedSlice) لتغذية
  // علامات الكثافة على شريط التقدّم — مُخزَّنة بـ useMemo كي لا يُعاد
  // إنشاء مصفوفة جديدة (وبالتالي إعادة رسم كل علامة) عند أي إعادة رسم
  // لـ VideoStage لا علاقة لها بالمقاطع نفسها (مثال: وميض تغذية راجعة اختصار)
  const segmentStartTimes = useMemo(() => slices.map((slice) => slice.start), [slices])

  // استعادة التركيز من iframe يوتيوب بعد كل تفاعل pointer — يضمن استجابة
  // اختصارات لوحة المفاتيح دوماً (انظر useFocusRetention للتفاصيل)
  useFocusRetention(stageRef, player.isReady)

  // إدارة تكرار المشهد (اختصارات 0/1/2/3) — معزول عن بقية الشجرة عبر
  // استطلاع مستقل بـ setInterval داخلياً، فلا يُعيد رسم المكوّنات الأخرى
  // عند كل نبضة وقت. نُفكِّك المراجع المستقرة (findCurrentScene/restartScene/
  // repeatScene) كاعتماديات للمعالجات بدل كائن sceneRepeat كاملاً، فلا تُعاد
  // بناء المعالجات إلا عند الحاجة الفعلية (لا عند كل إعادة رسم)
  const { repeatState: sceneRepeatState, findCurrentScene, restartScene, repeatScene } = useSceneRepeat(
    player,
    slices,
    isPlaying,
  )


  // يعرض تغذية راجعة لحظية (وميض أيقونة) لمدة قصيرة ثم يُخفيها تلقائياً؛
  // يُعيد ضبط المؤقّت في كل استدعاء حتى تبقى الأيقونة ظاهرة عند الضغط
  // المتكرر السريع على نفس الاختصار (مثال: c عدة مرات متتالية)
  const showShortcutFeedback = useCallback((label: string, icon: PlaybackShortcutFeedback['icon']) => {
    shortcutFeedbackIdCounter += 1
    setShortcutFeedback({ id: shortcutFeedbackIdCounter, label, icon })
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current)
    feedbackTimeoutRef.current = setTimeout(() => setShortcutFeedback(null), 700)
  }, [])

  const handleTogglePlayPause = useCallback(() => {
    const p = playerRef.current
    if (isPlaying) {
      p.pause()
      showShortcutFeedback(t('common.pause'), <Pause size={20} aria-hidden="true" />)
    } else {
      p.play()
      showShortcutFeedback(t('common.play'), <Play size={20} aria-hidden="true" />)
    }
  }, [isPlaying, showShortcutFeedback, t])

  const handleSpeedUp = useCallback(() => {
    const p = playerRef.current
    const nextRate = p.playbackRate + 0.5
    p.setPlaybackRate(nextRate)
    showShortcutFeedback(
      formatPlaybackRate(Math.min(nextRate, MAX_PLAYBACK_RATE)),
      <FastForward size={20} aria-hidden="true" />,
    )
  }, [showShortcutFeedback])

  const handleSlowDown = useCallback(() => {
    const p = playerRef.current
    const nextRate = p.playbackRate - 0.5
    p.setPlaybackRate(nextRate)
    showShortcutFeedback(
      formatPlaybackRate(Math.max(nextRate, MIN_PLAYBACK_RATE)),
      <Rewind size={20} aria-hidden="true" />,
    )
  }, [showShortcutFeedback])

  const handleToggleFullscreenShortcut = useCallback(() => {
    toggleFullscreen()
    showShortcutFeedback(
      isFullscreen ? t('video.feedback.exitFullscreen') : t('video.fullscreen'),
      isFullscreen ? <Minimize size={20} aria-hidden="true" /> : <Maximize size={20} aria-hidden="true" />,
    )
  }, [toggleFullscreen, isFullscreen, showShortcutFeedback, t])

  const handleResetSpeed = useCallback(() => {
    playerRef.current.setPlaybackRate(1)
    showShortcutFeedback('1×', <RotateCcw size={20} aria-hidden="true" />)
  }, [showShortcutFeedback])

  const handleSeekBy = useCallback(
    (direction: 1 | -1) => {
      const p = playerRef.current
      const upperBound = p.duration > 0 ? p.duration : Number.POSITIVE_INFINITY
      p.seekTo(Math.min(upperBound, Math.max(0, p.getCurrentTime() + direction * DOUBLE_TAP_SEEK_SECONDS)))
      showShortcutFeedback(
        t('video.feedback.seek', { sign: direction > 0 ? '+' : '−', seconds: DOUBLE_TAP_SEEK_SECONDS }),
        direction > 0 ? <FastForward size={20} aria-hidden="true" /> : <Rewind size={20} aria-hidden="true" />,
      )
    },
    [showShortcutFeedback, t],
  )

  const handlePrevScene = useCallback(() => {
    const p = playerRef.current
    const currentSlices = slicesRef.current
    const currentTime = p.getCurrentTime()
    const currentIndex = currentSlices.findIndex((s) => currentTime >= s.start && currentTime < s.end)
    const targetIndex = currentIndex > 0 ? currentIndex - 1 : 0
    if (currentSlices[targetIndex]) {
      p.seekTo(currentSlices[targetIndex].start)
      showShortcutFeedback(t('video.feedback.segment', { number: targetIndex + 1 }), <SkipBack size={20} aria-hidden="true" />)
    }
  }, [showShortcutFeedback, t])

  const handleNextScene = useCallback(() => {
    const p = playerRef.current
    const currentSlices = slicesRef.current
    const currentTime = p.getCurrentTime()
    const currentIndex = currentSlices.findIndex((s) => currentTime >= s.start && currentTime < s.end)
    const targetIndex = currentIndex < currentSlices.length - 1 ? currentIndex + 1 : currentSlices.length - 1
    if (currentSlices[targetIndex]) {
      p.seekTo(currentSlices[targetIndex].start)
      showShortcutFeedback(t('video.feedback.segment', { number: targetIndex + 1 }), <SkipForward size={20} aria-hidden="true" />)
    }
  }, [showShortcutFeedback, t])

  const handleVolumeUp = useCallback(() => {
    const p = playerRef.current
    const newVolume = clampVolume(p.getVolume() + VOLUME_STEP)
    p.setVolume(newVolume)
    showShortcutFeedback(`${newVolume}%`, <Volume2 size={20} aria-hidden="true" />)
  }, [showShortcutFeedback])

  const handleVolumeDown = useCallback(() => {
    const p = playerRef.current
    const newVolume = clampVolume(p.getVolume() - VOLUME_STEP)
    p.setVolume(newVolume)
    showShortcutFeedback(`${newVolume}%`, <Volume1 size={20} aria-hidden="true" />)
  }, [showShortcutFeedback])

  // Shortcut "m": mute or unmute, and say which one happened
  const handleToggleMute = useCallback(() => {
    const p = playerRef.current
    const willMute = !p.audio.isMuted
    p.toggleMute()
    showShortcutFeedback(
      willMute ? t('video.feedback.muted') : t('video.feedback.unmuted'),
      willMute ? <VolumeX size={20} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />,
    )
  }, [showShortcutFeedback, t])

  // اختصار "0": إعادة تشغيل المقطع الحالي من بدايته (مرة واحدة، بلا تكرار)
  const handleRestartScene = useCallback(() => {
    const scene = findCurrentScene()
    if (!scene) {
      showShortcutFeedback(t('video.feedback.noSegment'), <AlertCircle size={20} aria-hidden="true" />)
      return
    }
    restartScene(scene)
    showShortcutFeedback(t('video.feedback.restart'), <RotateCcw size={20} aria-hidden="true" />)
  }, [findCurrentScene, restartScene, showShortcutFeedback, t])

  // اختصارات "1"/"2"/"3": تكرار المقطع الحالي 2/3/4 مرات على التوالي
  const handleRepeatScene = useCallback(
    (totalLoops: number) => {
      const scene = findCurrentScene()
      if (!scene) {
        showShortcutFeedback(t('video.feedback.noSegment'), <AlertCircle size={20} aria-hidden="true" />)
        return
      }
      repeatScene(scene, totalLoops)
      showShortcutFeedback(t('video.feedback.repeat', { count: totalLoops }), <Repeat size={20} aria-hidden="true" />)
    },
    [findCurrentScene, repeatScene, showShortcutFeedback, t],
  )

  useMediaSession({
    enabled: player.isReady,
    title: player.videoTitle,
    isPlaying,
    duration: player.duration,
    playbackRate: player.playbackRate,
    getCurrentTime: player.getCurrentTime,
    controls: {
      onPlay: () => playerRef.current.play(),
      onPause: () => playerRef.current.pause(),
      onSeekTo: (seconds) => playerRef.current.seekTo(seconds),
      onPrevScene: handlePrevScene,
      onNextScene: handleNextScene,
    },
  })

  const handleToggleBookmark = useCallback(() => {
    const added = onToggleActiveBookmark()
    if (added === null) return
    showShortcutFeedback(
      added ? t('video.feedback.bookmarkAdded') : t('video.feedback.bookmarkRemoved'),
      <Star size={20} aria-hidden="true" />,
    )
  }, [onToggleActiveBookmark, showShortcutFeedback, t])

  useKeyboardShortcuts(player.isReady, {
    onTogglePlayPause: handleTogglePlayPause,
    onSpeedUp: handleSpeedUp,
    onSlowDown: handleSlowDown,
    onToggleFullscreen: handleToggleFullscreenShortcut,
    onResetSpeed: handleResetSpeed,
    onPrevScene: handlePrevScene,
    onNextScene: handleNextScene,
    onVolumeUp: handleVolumeUp,
    onVolumeDown: handleVolumeDown,
    onToggleMute: handleToggleMute,
    onRestartScene: handleRestartScene,
    onRepeatScene: handleRepeatScene,
    onShowHelp: onOpenShortcutsHelp,
    onFocusSearch,
    onToggleTranslationReveal: onToggleReveal,
    onToggleBookmark: handleToggleBookmark,
    onToggleReadingMode,
  })

  return (
    <div
      ref={stageRef}
      tabIndex={-1}
      data-testid="video-stage"
      className="relative aspect-video w-full overflow-hidden rounded-lg bg-black shadow-elevated outline-hidden"
    >
      {player.renderTarget.type === 'youtube' ? (
        <YouTubePlayerView
          containerId={player.renderTarget.containerId}
          isReady={player.isReady}
          loadError={player.loadError}
          loadErrorCode={player.loadErrorCode ?? null}
        />
      ) : player.renderTarget.type === 'vimeo' ? (
        <VimeoPlayerView
          containerId={player.renderTarget.containerId}
          isReady={player.isReady}
          loadError={player.loadError}
        />
      ) : (
        <LocalVideoPlayerView
          videoRef={player.renderTarget.videoRef}
          objectUrl={player.renderTarget.objectUrl}
          isReady={player.isReady}
          loadError={player.loadError}
        />
      )}

      {player.isReady && (
        <>
          {/* First in the fragment on purpose: everything after it (top bar, subtitles,
              control bar) stacks above it and stays tappable */}
          <VideoGestureLayer
            onTogglePlay={handleTogglePlayPause}
            onSeekBackward={() => handleSeekBy(-1)}
            onSeekForward={() => handleSeekBy(1)}
            onPrevScene={handlePrevScene}
            onNextScene={handleNextScene}
          />

          {!isCompact && (
            <VideoTopBar
              languageCode={sourceTrack.languageCode}
              onBack={onChangeVideo}
              trailingControls={
                <SubtitleQuickControls
                  viewMode={viewMode}
                  onCycleViewMode={() => onViewModeChange(nextViewMode(viewMode))}
                  sourceTrack={sourceTrack}
                  translationTrack={translationTrack}
                  placement={layout.placement}
                  onCyclePlacement={cyclePlacement}
                />
              }
            />
          )}

          {/* مؤشر تكرار المشهد النشط — يبقى ظاهراً طوال فترة التكرار
              ليُذكِّر المستخدم بأن المقطع الحالي يُعاد تشغيله N مرات،
              ويُوضّح التقدّم (المرّة الحالية من إجمالي المرّات) */}
          {sceneRepeatState && (
            <div className="pointer-events-none absolute inset-e-3 top-14 z-10 flex items-center gap-1.5 rounded-md bg-black/75 px-2.5 py-1 font-mono text-xs tabular-nums text-white shadow-elevated backdrop-blur-xs">
              <Repeat size={12} className="text-console" aria-hidden="true" />
              <span aria-live="polite">
                {`${sceneRepeatState.totalLoops - sceneRepeatState.remainingLoops + 1}/${sceneRepeatState.totalLoops}`}
              </span>
            </div>
          )}

          {!isCompact && (
          <SubtitleOverlay
            sourceTrack={sourceTrack}
            translationTrack={translationTrack}
            getCurrentTime={player.getCurrentTime}
            viewMode={viewMode}
            slices={slices}
            revealedIndex={revealedIndex}
            onToggleReveal={onToggleReveal}
            stageRef={stageRef}
            layout={layout}
            onLineOffsetChange={setLineOffset}
            onWordSelect={setSelectedWord}
          />
          )}

          {!isCompact && selectedWord && (
            <VideoWordCard
              selection={selectedWord}
              languageCode={translationTrack.languageCode}
              nativeLanguageCode={sourceTrack.languageCode}
              onClose={closeWordCard}
            />
          )}

          <PlaybackShortcutToast feedback={shortcutFeedback} />

          {!isCompact && (
          <div className="absolute inset-x-0 bottom-0">
            <VideoControlBar
              playerState={player.playerState}
              duration={player.duration}
              getCurrentTime={player.getCurrentTime}
              onPlay={player.play}
              onPause={player.pause}
              onSeek={player.seekTo}
              onToggleMute={player.toggleMute}
              onSetVolume={player.setVolume}
              audio={player.audio}
              isFullscreen={isFullscreen}
              onToggleFullscreen={toggleFullscreen}
              playbackRate={player.playbackRate}
              onSetPlaybackRate={player.setPlaybackRate}
              qualityLevels={player.qualityLevels}
              currentQuality={player.currentQuality}
               segmentStartTimes={segmentStartTimes}
               onTogglePictureInPicture={pictureInPicture.isSupported ? pictureInPicture.toggle : undefined}
              isPictureInPictureActive={pictureInPicture.isActive}
            />
          </div>
          )}
        </>
      )}
    </div>
  )
}
