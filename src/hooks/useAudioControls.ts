import { useCallback, useRef, useState } from 'react'
import type { AudioDriver } from '@/lib/audio/audioDrivers'
import { readAudioPreference, writeAudioPreference } from '@/lib/audio/audioPreference'
import {
  DEFAULT_AUDIO_STATE,
  areSameAudioState,
  toggledMute,
  withVolume,
  type AudioState,
} from '@/lib/audio/audioState'
import { isVolumeAdjustable } from '@/lib/audio/volumeSupport'

/** The audio state the control bar renders, plus whether this device lets the page set the level at all */
export interface AudioControlState extends AudioState {
  canSetVolume: boolean
}

export interface UseAudioControlsResult {
  audio: AudioControlState
  /** Sets the level (0-100); any level above 0 also unmutes */
  setVolume: (volume: number) => void
  toggleMute: () => void
  /** The level as the interface currently shows it, readable from event handlers without re-rendering */
  getVolume: () => number
  /**
   * Call when a player becomes ready, and whenever it reports a change. With `applyPreference` the saved level and
   * mute choice are pushed to the player first; either way the state shown is then taken from what the player reports.
   */
  syncWithPlayer: (options?: { applyPreference?: boolean }) => Promise<void>
}

/**
 * One implementation of "what is the volume and how do I change it" for every video source. The source-specific part
 * is the driver (`getDriver` returns null until the player exists); this hook owns the state, keeps it in step with
 * the player, and remembers the listener's choice for the next video.
 *
 * The state shown is updated at once (the slider must not lag behind the finger), written to the player, and
 * re-read from the player only when the player refuses the change or reports one of its own.
 */
export function useAudioControls(getDriver: () => AudioDriver | null): UseAudioControlsResult {
  const [state, setState] = useState<AudioState>(() => readAudioPreference() ?? DEFAULT_AUDIO_STATE)
  const [canSetVolume] = useState(isVolumeAdjustable)
  const stateRef = useRef(state)

  const commit = useCallback((next: AudioState) => {
    if (areSameAudioState(next, stateRef.current)) return
    stateRef.current = next
    setState(next)
  }, [])

  const adoptPlayerState = useCallback(async () => {
    const driver = getDriver()
    if (!driver) return
    try {
      const actual = await driver.read()
      if (actual) commit(actual)
    } catch {
      // Drivers report failure through null, so this is a driver bug; keep the state already shown rather than guess
    }
  }, [getDriver, commit])

  const apply = useCallback(
    async (next: AudioState) => {
      commit(next)
      writeAudioPreference(next)
      const driver = getDriver()
      if (!driver) return
      let accepted: boolean
      try {
        accepted = await driver.write(next)
      } catch {
        accepted = false
      }
      // The player refused (autoplay policy, unsupported device, embed restriction): show what it really does
      if (!accepted) await adoptPlayerState()
    },
    [commit, getDriver, adoptPlayerState],
  )

  const setVolume = useCallback((volume: number) => void apply(withVolume(volume)), [apply])
  const toggleMute = useCallback(() => void apply(toggledMute(stateRef.current)), [apply])
  const getVolume = useCallback(() => stateRef.current.volume, [])

  const syncWithPlayer = useCallback(
    async ({ applyPreference = false }: { applyPreference?: boolean } = {}) => {
      const driver = getDriver()
      if (!driver) return
      if (applyPreference) {
        const saved = readAudioPreference()
        if (saved) {
          commit(saved)
          try {
            await driver.write(saved)
          } catch {
            // Not applied: the next read below shows what the player really does
          }
        }
      }
      await adoptPlayerState()
    },
    [getDriver, commit, adoptPlayerState],
  )

  return { audio: { ...state, canSetVolume }, setVolume, toggleMute, getVolume, syncWithPlayer }
}
