import { safePlayerCall } from '@/lib/utils/safePlayerCall'
import type { YouTubePlayerInstance } from '@/types/youtube.types'
import type { VimeoPlayerInstance } from '@/types/vimeo.types'
import { clampVolume, fromUnitVolume, toUnitVolume, type AudioState } from './audioState'

/**
 * The only thing that differs between video sources: how to read the audio state and how to write it. The three
 * providers do not behave alike (a `<video>` is synchronous and reports changes, YouTube is synchronous but reports
 * nothing, Vimeo is asynchronous), so each gets a small driver and everything above them is shared.
 */
export interface AudioDriver {
  /** What the player reports now, or null when it cannot be read (not ready, bridge down) */
  read: () => AudioState | null | Promise<AudioState | null>
  /** Applies the state; false (or a rejection) when the player refused it */
  write: (state: AudioState) => boolean | Promise<boolean>
}

export function createMediaElementDriver(video: HTMLMediaElement): AudioDriver {
  return {
    read: () =>
      safePlayerCall<AudioState | null>(
        () => ({ volume: fromUnitVolume(video.volume), isMuted: video.muted }),
        null,
      ),
    write: (state) =>
      safePlayerCall(() => {
        // Devices that cannot set the volume ignore the first line and still honour the second
        video.volume = toUnitVolume(state.volume)
        video.muted = state.isMuted
        return true
      }, false),
  }
}

type YouTubeAudioPlayer = Pick<YouTubePlayerInstance, 'getVolume' | 'isMuted' | 'setVolume' | 'mute' | 'unMute'>

export function createYouTubeDriver(player: YouTubeAudioPlayer): AudioDriver {
  return {
    read: () =>
      safePlayerCall<AudioState | null>(
        () => ({ volume: clampVolume(player.getVolume()), isMuted: player.isMuted() }),
        null,
      ),
    write: (state) =>
      safePlayerCall(() => {
        player.setVolume(state.volume)
        if (state.isMuted) player.mute()
        else player.unMute()
        return true
      }, false),
  }
}

type VimeoAudioPlayer = Pick<VimeoPlayerInstance, 'getVolume' | 'getMuted' | 'setVolume' | 'setMuted'>

export function createVimeoDriver(player: VimeoAudioPlayer): AudioDriver {
  return {
    read: async () => {
      try {
        const [volume, isMuted] = await Promise.all([player.getVolume(), player.getMuted()])
        return { volume: fromUnitVolume(volume), isMuted }
      } catch {
        return null
      }
    },
    write: async (state) => {
      try {
        // Apply mute first: setVolume emits volumechange, and a sync triggered mid-write would otherwise read a
        // stale muted flag before setMuted runs.
        await player.setMuted(state.isMuted)
        await player.setVolume(toUnitVolume(state.volume))
        return true
      } catch {
        // Vimeo rejects the call on devices and embeds that do not allow it; the caller re-reads the real state
        return false
      }
    },
  }
}
