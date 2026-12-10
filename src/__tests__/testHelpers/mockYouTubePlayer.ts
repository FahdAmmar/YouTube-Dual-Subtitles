import type { YouTubePlayerInstance } from '@/types/youtube.types'

/** نفس نوع options الذي تتوقعه واجهة window.YT.Player الحقيقية تماماً — مُشتق مباشرة من التصريح العام في youtube.types.ts بدل تكراره أو اللجوء إلى any */
export type MockYouTubePlayerOptions = ConstructorParameters<NonNullable<Window['YT']>['Player']>[1]

/**
 * محاكٍ بسيط لمشغّل يوتيوب لاستخدامه في اختبارات jsdom، حيث لا يتوفر
 * سكربت يوتيوب الحقيقي (ولا الشبكة للوصول إليه أصلاً). يُنفّذ الحد الأدنى
 * من واجهة YouTubePlayerInstance المطلوبة فعلياً من قِبل useYouTubePlayer،
 * ويحاكي بدقة سلوكين حقيقيين مهمين للاختبار:
 * 1) استدعاء onReady بشكل غير متزامن (setTimeout) تماماً كما يفعل يوتيوب فعلياً
 * 2) إصدار onStateChange بحالة PLAYING عند استدعاء playVideo()، لتفعيل
 *    مسارات الكود التي تعتمد على isPlaying (مثل usePlayerTime)
 */
export class MockYouTubePlayer implements YouTubePlayerInstance {
  private time = 0
  private rate = 1
  private volume = 100
  private muted = false
  private readonly options: MockYouTubePlayerOptions

  constructor(elementId: string, options: MockYouTubePlayerOptions) {
    const container = document.getElementById(elementId)
    if (!container) {
      throw new Error(`MockYouTubePlayer: container #${elementId} not found`)
    }
    this.options = options
    setTimeout(() => this.options.events?.onReady?.({ target: this }), 0)
  }

  getVideoData(): { video_id: string; title: string; author: string } {
    return { video_id: this.options.videoId, title: 'فيديو تجريبي للاختبار', author: 'قناة تجريبية' }
  }

  setTime(seconds: number): void {
    this.time = seconds
  }

  /** يقرأ الاختبار الصوت كما وصل فعلياً إلى المشغّل */
  getAudio(): { volume: number; muted: boolean } {
    return { volume: this.volume, muted: this.muted }
  }

  /** يحاكي تشغيلاً بدأ صامتاً بسبب سياسة التشغيل التلقائي في المتصفح */
  simulateAutoplayMute(): void {
    this.muted = true
  }

  getDuration(): number {
    return 120
  }

  getCurrentTime(): number {
    return this.time
  }

  getPlayerState(): 1 {
    return 1
  }

  playVideo(): void {
    // محاكاة سلوك يوتيوب الحقيقي: تشغيل الفيديو يُصدر onStateChange بحالة PLAYING
    this.options.events?.onStateChange?.({ data: 1, target: this })
  }

  pauseVideo(): void {
    // محاكاة سلوك يوتيوب الحقيقي: إيقاف الفيديو مؤقتاً يُصدر onStateChange بحالة PAUSED
    this.options.events?.onStateChange?.({ data: 2, target: this })
  }

  seekTo(seconds: number): void {
    this.time = seconds
  }

  // الصوت يُحفظ فعلياً (كما يفعل المشغّل الحقيقي)، كي تتمكن الاختبارات من التحقق من القيمة التي وصلت إليه
  mute(): void {
    this.muted = true
  }

  unMute(): void {
    this.muted = false
  }

  isMuted(): boolean {
    return this.muted
  }

  setVolume(volume: number): void {
    this.volume = volume
  }

  getVolume(): number {
    return this.volume
  }

  setPlaybackRate(suggestedRate: number): void {
    this.rate = suggestedRate
  }

  getPlaybackRate(): number {
    return this.rate
  }

  destroy(): void {}

  getAvailableQualityLevels(): string[] {
    return ['hd1080', 'hd720', 'large', 'medium', 'small', 'tiny', 'auto']
  }

  setPlaybackQuality(_quality: string): void {}

  getPlaybackQuality(): string {
    return 'auto'
  }
}

/**
 * تركيب window.YT بالمحاكي أعلاه — يُستدعى من beforeEach في كل ملف اختبار
 * onInstanceCreated اختياري: يمرَّر إليه كل مشغّل جديد فور إنشائه، ليتمكن
 * الاختبار من الاحتفاظ بمرجع إليه (مثال: لاستدعاء setTime لاحقاً) دون
 * الحاجة لتوسيع الفئة يدوياً أو إسناد this إلى متغيّر محلي في كل ملف اختبار
 */
export function installMockYouTubeApi(onInstanceCreated?: (player: MockYouTubePlayer) => void): void {
  class TrackedMockYouTubePlayer extends MockYouTubePlayer {
    constructor(elementId: string, options: MockYouTubePlayerOptions) {
      super(elementId, options)
      onInstanceCreated?.(this)
    }
  }

  window.YT = { Player: TrackedMockYouTubePlayer }
}
