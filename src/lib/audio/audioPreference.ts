import { STORAGE_KEYS } from '@/constants/theme.constants'
import { normalizeAudioState, type AudioState } from './audioState'

/** The listener's last volume and mute choice, or null when nothing usable is saved (first visit, corrupt data, blocked storage) */
export function readAudioPreference(): AudioState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.AUDIO)
    return raw ? normalizeAudioState(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

export function writeAudioPreference(state: AudioState): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.AUDIO, JSON.stringify({ volume: state.volume, isMuted: state.isMuted }))
  } catch {
    // Quota or private browsing: the choice still applies to this video, it just is not remembered
  }
}
