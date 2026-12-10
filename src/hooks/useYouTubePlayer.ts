import { useCallback, useEffect, useRef, useState } from 'react'
import { loadYouTubeIframeAPI } from '@/lib/youtube/loadYouTubeIframeAPI'
import { describeYouTubeError } from '@/lib/youtube/youtubeErrors'
import { safePlayerCall } from '@/lib/utils/safePlayerCall'
import { YT_PLAYER_STATE } from '@/types/youtube.types'
import type { YouTubePlayerInstance, YouTubePlayerState } from '@/types/youtube.types'
import { useAudioControls, type AudioControlState } from './useAudioControls'
import { createYouTubeDriver } from '@/lib/audio/audioDrivers'
import { useI18n } from './useI18n'
import { resolveMessage, type LocalizedMessage } from '@/lib/i18n/localizedMessage'
import type { MessageKey } from '@/lib/i18n/runtime'

// نطاق سرعة التشغيل المدعوم — يطابق المجموعة القياسية التي يدعمها يوتيوب
// فعلياً (0.25× إلى 2×)، ويتوافق تماماً مع خطوات ±0.5 المطلوبة من لوحة
// المفاتيح (1× → 1.5× → 2× والعكس)، فلا حاجة لاستدعاء
// getAvailablePlaybackRates (غير مدعومة على أي حال لكل الفيديوهات بنفس الشكل)
export const MIN_PLAYBACK_RATE = 0.25
export const MAX_PLAYBACK_RATE = 2

const DEFAULT_QUALITY_LEVELS = ['hd2160', 'hd1080', 'hd720', 'large', 'medium', 'small', 'tiny', 'auto']

export interface UseYouTubePlayerResult {
  /** عنصر الحاوية الذي يجب ربطه بالـ DOM ليحل محله المشغّل */
  containerId: string
  duration: number
  playerState: YouTubePlayerState
  isReady: boolean
  loadError: string | null
  /** The code YouTube reported with the error (see describeYouTubeError); null for failures that have none */
  loadErrorCode: number | null
  /** عنوان الفيديو كما يُرسله يوتيوب — يُستخدم في عرض سجل المشاهدات فقط، فارغ حتى onReady */
  videoTitle: string | null
  play: () => void
  pause: () => void
  seekTo: (seconds: number) => void
  toggleMute: () => void
  setVolume: (volume: number) => void
  /** سرعة التشغيل الحالية (1 = طبيعية)، مُدارة كحالة React لأنها تُعرض في الواجهة */
  playbackRate: number
  /** يضبط سرعة التشغيل مع تحديد النطاق تلقائياً ضمن [0.25×, 2×] */
  setPlaybackRate: (rate: number) => void
  /**
   * قراءة الوقت الحالي بشكل فوري (Imperative) دون إحداث إعادة رسم.
   * مصمم عمداً كدالة وليس قيمة حالة (state) — انظر usePlayerTime للتفاصيل
   */
  getCurrentTime: () => number
  /** قراءة فورية لحالة الصوت الحالية */
  audio: AudioControlState
  /** قراءة فورية لمستوى الصوت الحالي */
  getVolume: () => number
  /** مستويات الجودة المتاحة من يوتيوب لهذا الفيديو */
  qualityLevels: string[]
  /** مستوى الجودة الحالي */
  currentQuality: string
  /** ضبط مستوى الجودة المفضل */
  setQuality: (quality: string) => void
}

/**
 * Development diagnostics only. A page's Referrer-Policy normally comes from a response header, which scripts cannot
 * read, so this reports the one place scripts can see: a <meta name="referrer"> tag (the app sets none).
 */
function referrerMeta(): string {
  return document.querySelector('meta[name="referrer"]')?.getAttribute('content') ?? '(no meta tag)'
}

/**
 * Hook يغلّف دورة حياة مشغّل يوتيوب: التحميل، الإنشاء، التحكم، والتنظيف
 * (destroy) عند إلغاء تركيب المكوّن أو تغيّر معرّف الفيديو.
 *
 * قرار هندسي مهم: هذا الـ Hook لا "يستطلع" الوقت الحالي داخلياً كحالة
 * تفاعلية (useState) كما كان سابقاً. السبب: أي مكوّن يستدعي هذا الـ Hook
 * (وهو AppShell، أعلى الشجرة) كان سيُعاد رسمه بالكامل 8 مرات في الثانية
 * أثناء التشغيل. بدل ذلك، نُعيد getCurrentTime كدالة قراءة فورية فقط،
 * ويتولى usePlayerTime (المُستدعى فقط داخل المكوّنات التي تحتاج الوقت
 * فعلياً: شريط التحكم ولوحة النص المتزامن) مسؤولية الاشتراك في تغيّرات
 * الوقت عبر useSyncExternalStore، فتبقى إعادة الرسم الدورية معزولة.
 *
 * قرار هندسي ثانٍ: controls: 0 يُخفي واجهة تحكم يوتيوب الافتراضية
 * بالكامل. هذا ضروري لتحقيق تصميم واجهة تحكم مخصصة بالكامل (شريط تقدّم،
 * صوت، ملء شاشة بتصميمنا الخاص) — لكنه يعني أننا مسؤولون الآن عن توفير
 * كل وظيفة تحكم كانت يوتيوب توفرها افتراضياً (انظر VideoControlBar)
 */
export function useYouTubePlayer(videoId: string | null): UseYouTubePlayerResult {
  const { t } = useI18n()
  // A lazy initial state runs once; `useRef(expression)` would build a random id on every render and drop it
  const [containerId] = useState(() => `yt-player-${Math.random().toString(36).slice(2)}`)
  const playerRef = useRef<YouTubePlayerInstance | null>(null)

  const [duration, setDuration] = useState(0)
  const [playerState, setPlayerState] = useState<YouTubePlayerState>(YT_PLAYER_STATE.UNSTARTED)
  const [isReady, setIsReady] = useState(false)
  // The message and the original provider code travel together, so one reset clears both
  const [loadFailure, setLoadFailure] = useState<{ message: LocalizedMessage; code: number | null } | null>(null)
  const [videoTitle, setVideoTitle] = useState<string | null>(null)
  const [playbackRate, setPlaybackRateState] = useState(1)
  const [qualityLevels, setQualityLevels] = useState<string[]>([])
  const [currentQuality, setCurrentQuality] = useState<string>('auto')
  const consecutiveErrors = useRef(0)

  // Volume and mute are the shared audio controls; this hook only says how to reach the YouTube player
  const getAudioDriver = useCallback(() => (playerRef.current ? createYouTubeDriver(playerRef.current) : null), [])
  const { audio, setVolume, toggleMute, getVolume, syncWithPlayer } = useAudioControls(getAudioDriver)

  useEffect(() => {
    if (!videoId) return

    let isCancelled = false
    // The element the API replaces with its <iframe>. It is a child this effect creates, never the element React
    // rendered: destroy() removes the iframe together with the element it replaced, which would leave a later
    // player (another video, a remount) with nothing to attach to.
    let playerHost: HTMLElement | null = null
    setIsReady(false)
    setLoadFailure(null)
    setVideoTitle(null)
    // إعادة الضبط لسرعة التشغيل الطبيعية عند تحميل فيديو جديد — سلوك
    // متوقَّع (مطابق لسلوك يوتيوب نفسه ومعظم مشغّلات الفيديو الأخرى) بدل
    // توريث سرعة كانت مضبوطة للفيديو السابق
    setPlaybackRateState(1)

    const fail = (messageKey: MessageKey, code: number | null = null) => {
      setLoadFailure({ message: { key: messageKey }, code })
    }

    const createPlayer = (api: NonNullable<Window['YT']>) => {
      const container = document.getElementById(containerId)
      if (!container) throw new Error(`The player container #${containerId} is not in the page`)
      playerHost = document.createElement('div')
      playerHost.id = `${containerId}-player`
      // The API copies the replaced element's attributes onto its iframe, so the host looks like the container
      playerHost.className = container.className
      container.appendChild(playerHost)

      playerRef.current = new api.Player(playerHost.id, {
        videoId,
        // Only documented options: the IFrame API reference lists videoId, playerVars and events (plus size).
        // `origin` is how the player is told which page embeds it; YouTube refuses playback (error 153) when it
        // cannot identify the client, so the Referer must also reach it (never `Referrer-Policy: no-referrer`).
        playerVars: {
          origin: window.location.origin,
          rel: 0,
          modestbranding: 1,
          controls: 0,
          disablekb: 1,
        },
        events: {
          onReady: (event) => {
            if (import.meta.env.DEV) {
              console.info('[youtube] player ready', {
                iframeSrc: container.querySelector('iframe')?.getAttribute('src'),
                pageOrigin: window.location.origin,
                referrerMeta: referrerMeta(),
              })
            }
            setIsReady(true)
            setDuration(safePlayerCall(() => event.target.getDuration(), 0))
            const levels = safePlayerCall(() => event.target.getAvailableQualityLevels(), [] as string[])
            setQualityLevels(levels.length > 0 ? levels : DEFAULT_QUALITY_LEVELS)
            setCurrentQuality(safePlayerCall(() => event.target.getPlaybackQuality(), 'auto'))
            // العنوان لعرض سجل المشاهدات فقط — فشل قراءته ليس خطأً حرجاً بأي شكل
            const title = safePlayerCall(() => event.target.getVideoData().title, '')
            setVideoTitle(title || null)
            // Put the saved volume on this video, then show what the player reports
            void syncWithPlayer({ applyPreference: true })
          },
          onStateChange: (event) => {
            setPlayerState(event.data)
            // YouTube sends no volume events, so a state change is the moment to re-read it (an autoplay
            // policy can start the video muted without telling us)
            void syncWithPlayer()
            if (event.data === YT_PLAYER_STATE.PLAYING) {
              setDuration(safePlayerCall(() => event.target.getDuration(), 0))
              setCurrentQuality(safePlayerCall(() => event.target.getPlaybackQuality(), 'auto'))
            }
            consecutiveErrors.current = 0
          },
          onError: (event) => {
            const { code, messageKey } = describeYouTubeError(event?.data)
            // Development only: this names the page and the video, which a production console should not show
            if (import.meta.env.DEV) {
              console.warn('[youtube] player error', {
                code,
                videoId,
                pageOrigin: window.location.origin,
                protocol: window.location.protocol,
                referrerMeta: referrerMeta(),
              })
            }
            fail(messageKey, code)
          },
        },
      })
    }

    // Two outcomes are told apart on purpose: the script not loading is about the connection, while a player that
    // cannot be built is not, and a connection message for it would send the user to the wrong fix
    loadYouTubeIframeAPI().then(
      () => {
        if (isCancelled) return
        const api = window.YT
        try {
          if (!api) throw new Error('The YouTube API reported ready but window.YT is missing')
          createPlayer(api)
        } catch (error) {
          if (import.meta.env.DEV) console.error('[youtube] could not build the player', error)
          playerHost?.remove()
          fail('video.error.youtube.init')
        }
      },
      (error: unknown) => {
        if (isCancelled) return
        if (import.meta.env.DEV) console.error('[youtube] could not load the IFrame API', error)
        fail('video.error.youtube.apiLoad')
      },
    )

    return () => {
      isCancelled = true
      safePlayerCall(() => playerRef.current?.destroy(), undefined)
      playerRef.current = null
      // Normally already gone with the iframe that replaced it; this only matters when building the player failed
      playerHost?.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId])

  // دالة مستقرة (نفس المرجع بين عمليات إعادة الرسم) تقرأ الوقت الحالي
  // مباشرة من كائن المشغّل دون المرور بحالة React
  //
  // إصلاح حرج (Bug Fix): هذه الدالة بالذات تُمرَّر مباشرة كـ getSnapshot
  // إلى useSyncExternalStore داخل usePlayerTime، والتي يستدعيها React أثناء
  // طور الرسم (Render) — أي استثناء غير محمي هنا يصل مباشرة إلى
  // ErrorBoundary ويستبدل الصفحة بأكملها. بما أن getCurrentTime() تعبر
  // فعلياً جسر postMessage نحو iframe مستضاف على domain يوتيوب، فهي عرضة
  // لانقطاعات حقيقية (تقييد تبويب غير نشط، انقطاع شبكة مؤقت...) تزداد
  // احتمالاً كلما طال زمن التشغيل — وهذا يفسّر تحديداً ظهور الخطأ "بعد
  // فترة من التشغيل" لا فور بدايته. safePlayerCall يضمن إرجاع آخر سلوك
  // آمن (0) بدل إسقاط التطبيق كله عند أي فشل مؤقت من هذا النوع
  const getCurrentTime = useCallback(() => safePlayerCall(() => playerRef.current?.getCurrentTime() ?? 0, 0), [])

  const setPlaybackRate = useCallback((rate: number) => {
    const clampedRate = Math.min(Math.max(rate, MIN_PLAYBACK_RATE), MAX_PLAYBACK_RATE)
    const player = playerRef.current
    if (!player) return
    safePlayerCall(() => player.setPlaybackRate(clampedRate), undefined)
    setPlaybackRateState(clampedRate)
  }, [])

  const setQuality = useCallback((quality: string) => {
    const player = playerRef.current
    if (!player) return
    safePlayerCall(() => player.setPlaybackQuality(quality), undefined)
    setCurrentQuality(quality)
  }, [])

  return {
    containerId,
    duration,
    playerState,
    isReady,
    loadError: resolveMessage(t, loadFailure?.message ?? null),
    loadErrorCode: loadFailure?.code ?? null,
    videoTitle,
    play: () => safePlayerCall(() => playerRef.current?.playVideo(), undefined),
    pause: () => safePlayerCall(() => playerRef.current?.pauseVideo(), undefined),
    seekTo: (seconds: number) => safePlayerCall(() => playerRef.current?.seekTo(seconds, true), undefined),
    toggleMute,
    setVolume,
    playbackRate,
    setPlaybackRate,
    getCurrentTime,
    audio,
    getVolume,
    qualityLevels,
    currentQuality,
    setQuality,
  }
}
