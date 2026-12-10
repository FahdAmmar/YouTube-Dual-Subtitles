import type { YouTubePlayerInstance, YouTubePlayerState } from '@/types/youtube.types'

type YtPlayerConstructor = NonNullable<Window['YT']>['Player']
export type FakePlayerOptions = ConstructorParameters<YtPlayerConstructor>[1]

/**
 * A stand-in for the YouTube IFrame Player API that keeps the behaviours Google documents and the success-only
 * `MockYouTubePlayer` hides, so a test can fail for the same reasons the real API would make the app fail:
 *
 * - the constructor needs an element that is in the document, and REPLACES it with an <iframe>
 *   ("The IFrame API will replace the specified element with the <iframe> element");
 * - `destroy()` removes that <iframe> ("Removes the <iframe> containing the player").
 *
 * It is NOT YouTube: it cannot tell whether a real video plays, and it never contacts the network. Events are
 * emitted by the test (`emitReady`, `emitError`) instead of arriving by postMessage, so a test decides the order.
 */
export class FakeYouTubePlayer implements YouTubePlayerInstance {
  readonly targetId: string
  readonly options: FakePlayerOptions
  readonly iframe: HTMLIFrameElement
  destroyCalls = 0
  playCalls = 0
  private time = 0
  private rate = 1
  private volume = 100
  private muted = false

  constructor(targetId: string, options: FakePlayerOptions) {
    const target = document.getElementById(targetId)
    if (!target) throw new TypeError(`YT.Player: no element with id "${targetId}" in the document`)
    this.targetId = targetId
    this.options = options

    const params = new URLSearchParams({ enablejsapi: '1' })
    for (const [name, value] of Object.entries(options.playerVars ?? {})) params.set(name, String(value))
    this.iframe = document.createElement('iframe')
    this.iframe.setAttribute('src', `https://www.youtube.com/embed/${options.videoId}?${params.toString()}`)
    target.replaceWith(this.iframe)
  }

  emitReady(): void {
    this.options.events?.onReady?.({ target: this })
  }

  emitError(code: number): void {
    this.options.events?.onError?.({ data: code })
  }

  emitState(state: YouTubePlayerState): void {
    this.options.events?.onStateChange?.({ data: state, target: this })
  }

  destroy(): void {
    this.destroyCalls += 1
    this.iframe.remove()
  }

  playVideo(): void {
    this.playCalls += 1
    this.emitState(1)
  }

  pauseVideo(): void {
    this.emitState(2)
  }

  seekTo(seconds: number): void {
    this.time = seconds
  }

  getCurrentTime(): number {
    return this.time
  }

  getDuration(): number {
    return 120
  }

  getPlayerState(): YouTubePlayerState {
    return 1
  }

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

  getAvailableQualityLevels(): string[] {
    return []
  }

  setPlaybackQuality(): void {}

  getPlaybackQuality(): string {
    return 'auto'
  }

  getVideoData(): { video_id: string; title: string; author: string } {
    return { video_id: this.options.videoId, title: 'Fake video', author: 'Fake channel' }
  }
}

/** Puts the fake on `window.YT`; `players` lists every player the app managed to construct, in order. */
export function installFakeYouTubeApi(): { players: FakeYouTubePlayer[] } {
  const players: FakeYouTubePlayer[] = []
  window.YT = {
    Player: class extends FakeYouTubePlayer {
      constructor(targetId: string, options: FakePlayerOptions) {
        super(targetId, options)
        players.push(this)
      }
    },
  }
  return { players }
}
