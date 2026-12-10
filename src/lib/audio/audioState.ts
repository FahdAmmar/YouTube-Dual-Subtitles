/** What the volume control shows and stores: a level from 0 to 100 and a separate mute switch, for every video source */
export interface AudioState {
  volume: number
  isMuted: boolean
}

export const DEFAULT_AUDIO_STATE: AudioState = { volume: 100, isMuted: false }

/** How much the volume keys change the level */
export const VOLUME_STEP = 10

/** Unmuting from a level of 0 would stay silent, so it goes back to a comfortable middle level instead */
export const UNMUTE_FALLBACK_VOLUME = 50

/** A whole number from 0 to 100; anything that is not a finite number becomes the default level */
export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_AUDIO_STATE.volume
  return Math.round(Math.min(100, Math.max(0, value)))
}

/** Choosing a level is also choosing to hear it: any level above 0 unmutes, and 0 is the same as muted */
export function withVolume(volume: number): AudioState {
  const level = clampVolume(volume)
  return { volume: level, isMuted: level === 0 }
}

export function toggledMute(state: AudioState): AudioState {
  if (state.isMuted || state.volume === 0) {
    return { volume: state.volume === 0 ? UNMUTE_FALLBACK_VOLUME : state.volume, isMuted: false }
  }
  return { volume: state.volume, isMuted: true }
}

/** The level the listener actually hears */
export function effectiveVolume(state: AudioState): number {
  return state.isMuted ? 0 : state.volume
}

/** `<video>` and Vimeo take 0 to 1; the app works in 0 to 100 like YouTube */
export function toUnitVolume(volume: number): number {
  return clampVolume(volume) / 100
}

export function fromUnitVolume(unit: number): number {
  return clampVolume(unit * 100)
}

/** Reads stored or untrusted data back into a valid state, or null when it has no usable level */
export function normalizeAudioState(raw: unknown): AudioState | null {
  if (typeof raw !== 'object' || raw === null) return null
  const record = raw as { volume?: unknown; isMuted?: unknown }
  if (typeof record.volume !== 'number' || !Number.isFinite(record.volume)) return null
  return { volume: clampVolume(record.volume), isMuted: record.isMuted === true }
}

export function areSameAudioState(a: AudioState, b: AudioState): boolean {
  return a.volume === b.volume && a.isMuted === b.isMuted
}
