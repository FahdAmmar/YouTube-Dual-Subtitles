import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { safePlayerCall } from '@/lib/utils/safePlayerCall'
import { MIN_PLAYBACK_RATE, MAX_PLAYBACK_RATE } from './useYouTubePlayer'
import { YT_PLAYER_STATE } from '@/types/youtube.types'
import type { YouTubePlayerState } from '@/types/youtube.types'
import { useAudioControls, type AudioControlState } from './useAudioControls'
import { createMediaElementDriver } from '@/lib/audio/audioDrivers'
import { useI18n } from './useI18n'
import { resolveMessage, type LocalizedMessage } from '@/lib/i18n/localizedMessage'

export interface UseLocalVideoPlayerResult {
  /** مرجع عنصر <video> الفعلي — يجب ربطه بعنصر <video> في الشجرة كي يعمل هذا الـ Hook */
  videoRef: RefObject<HTMLVideoElement>
  duration: number
  playerState: YouTubePlayerState
  isReady: boolean
  loadError: string | null
  play: () => void
  pause: () => void
  seekTo: (seconds: number) => void
  toggleMute: () => void
  setVolume: (volume: number) => void
  playbackRate: number
  setPlaybackRate: (rate: number) => void
  getCurrentTime: () => number
  audio: AudioControlState
  getVolume: () => number
}

/** ترجمة رمز خطأ عنصر <video> القياسي إلى رسالة عربية مفهومة للمستخدم */
function describeMediaError(error: MediaError | null): LocalizedMessage {
  if (!error) return { key: 'video.error.local.generic' }
  switch (error.code) {
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return { key: 'video.error.local.unsupported' }
    case MediaError.MEDIA_ERR_DECODE:
      return { key: 'video.error.local.decode' }
    case MediaError.MEDIA_ERR_NETWORK:
      return { key: 'video.error.local.network' }
    default:
      return { key: 'video.error.local.generic' }
  }
}

/**
 * Hook يشغّل ملف فيديو محلي (عبر Object URL منشأ من File مباشرة) باستخدام
 * عنصر <video> قياسي في HTML5 بدل واجهة يوتيوب الخارجية.
 *
 * قرار معماري أساسي: هذا الـ Hook يُعيد بالضبط نفس "شكل" النتيجة الذي
 * يُعيده useYouTubePlayer (نفس أسماء الحقول والدوال) عمداً — بحيث يستطيع
 * useVideoPlayer (المُجمِّع فوق كليهما) تقديم واجهة موحّدة واحدة لبقية
 * التطبيق (شريط التحكم، الترجمة المزدوجة، اختصارات لوحة المفاتيح...)، فلا
 * تحتاج تلك المكوّنات لمعرفة نوع مصدر الفيديو إطلاقاً. الفرق الوحيد بين
 * الهوكين هو videoRef (بدل containerId)، لأن آلية "الحاوية" التي تُركَّب
 * فيها كل تقنية تختلف جوهرياً (iframe يوتيوب مقابل عنصر <video> مباشر)
 */
export function useLocalVideoPlayer(objectUrl: string | null): UseLocalVideoPlayerResult {
  const { t } = useI18n()
  const videoRef = useRef<HTMLVideoElement>(null)

  const [duration, setDuration] = useState(0)
  const [playerState, setPlayerState] = useState<YouTubePlayerState>(YT_PLAYER_STATE.UNSTARTED)
  const [isReady, setIsReady] = useState(false)
  const [loadError, setLoadError] = useState<LocalizedMessage | null>(null)
  const [playbackRate, setPlaybackRateState] = useState(1)

  // Volume and mute are the shared audio controls; this hook only says how to reach the <video> element
  const getAudioDriver = useCallback(() => (videoRef.current ? createMediaElementDriver(videoRef.current) : null), [])
  const { audio, setVolume, toggleMute, getVolume, syncWithPlayer } = useAudioControls(getAudioDriver)

  useEffect(() => {
    const video = videoRef.current
    if (!objectUrl || !video) return

    setIsReady(false)
    setLoadError(null)
    setPlaybackRateState(1)
    // Put the saved volume on this video, then show what the element reports
    void syncWithPlayer({ applyPreference: true })

    function handleLoadedMetadata() {
      setDuration(safePlayerCall(() => video!.duration || 0, 0))
      setIsReady(true)
      // الحالة الأقرب مفاهيمياً لـ CUED في يوتيوب: مُحمَّل وجاهز، لم يبدأ التشغيل بعد
      setPlayerState(YT_PLAYER_STATE.PAUSED)
    }
    function handlePlay() {
      setPlayerState(YT_PLAYER_STATE.PLAYING)
    }
    function handlePause() {
      setPlayerState(YT_PLAYER_STATE.PAUSED)
    }
    function handleEnded() {
      setPlayerState(YT_PLAYER_STATE.ENDED)
    }
    function handleError() {
      setLoadError(describeMediaError(video!.error))
    }
    // Fired by every change of volume or mute, whoever made it (the slider, the keys, picture-in-picture)
    function handleVolumeChange() {
      void syncWithPlayer()
    }

    video.addEventListener('loadedmetadata', handleLoadedMetadata)
    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)
    video.addEventListener('ended', handleEnded)
    video.addEventListener('error', handleError)
    video.addEventListener('volumechange', handleVolumeChange)

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata)
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
      video.removeEventListener('ended', handleEnded)
      video.removeEventListener('error', handleError)
      video.removeEventListener('volumechange', handleVolumeChange)
    }
  }, [objectUrl, syncWithPlayer])

  const getCurrentTime = useCallback(() => safePlayerCall(() => videoRef.current?.currentTime ?? 0, 0), [])

  const play = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    const playResult = video.play()
    // video.play() تُعيد Promise حسب المعيار الحديث، قد يُرفض (مثال:
    // NotAllowedError بسبب سياسات التشغيل التلقائي في المتصفح، أو
    // AbortError إذا استُدعيت pause() بسرعة بعدها مباشرة) — تجاهل الرفض
    // بأمان بدل ترك Unhandled Promise Rejection يظهر في طرفية المتصفح.
    // التحقق من وجود catch أولاً ضروري: بعض البيئات غير القياسية (jsdom في
    // الاختبارات مثلاً) لا تُعيد Promise فعلياً رغم أن كل المتصفحات
    // الحديثة تفعل — استدعاء catch على undefined مباشرة كان سيُسقط التطبيق
    if (playResult && typeof playResult.catch === 'function') {
      playResult.catch(() => {})
    }
  }, [])

  const pause = useCallback(() => {
    safePlayerCall(() => videoRef.current?.pause(), undefined)
  }, [])

  const seekTo = useCallback((seconds: number) => {
    const video = videoRef.current
    if (!video) return
    safePlayerCall(() => {
      video.currentTime = seconds
    }, undefined)
  }, [])

  const setPlaybackRate = useCallback((rate: number) => {
    const clampedRate = Math.min(Math.max(rate, MIN_PLAYBACK_RATE), MAX_PLAYBACK_RATE)
    const video = videoRef.current
    if (video) safePlayerCall(() => (video.playbackRate = clampedRate), undefined)
    setPlaybackRateState(clampedRate)
  }, [])

  return {
    videoRef,
    duration,
    playerState,
    isReady,
    loadError: resolveMessage(t, loadError),
    play,
    pause,
    seekTo,
    toggleMute,
    setVolume,
    playbackRate,
    setPlaybackRate,
    getCurrentTime,
    audio,
    getVolume,
  }
}
