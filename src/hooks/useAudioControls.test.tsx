import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAudioControls } from './useAudioControls'
import type { AudioDriver } from '@/lib/audio/audioDrivers'
import type { AudioState } from '@/lib/audio/audioState'
import { readAudioPreference, writeAudioPreference } from '@/lib/audio/audioPreference'

function fakeDriver(initial: AudioState = { volume: 100, isMuted: false }) {
  const player = { ...initial }
  const driver: AudioDriver & { player: AudioState; refuse: boolean } = {
    player,
    refuse: false,
    read: () => ({ ...player }),
    write: (state) => {
      if (driver.refuse) return false
      player.volume = state.volume
      player.isMuted = state.isMuted
      return true
    },
  }
  return driver
}

beforeEach(() => {
  window.localStorage.clear()
})

describe('useAudioControls', () => {
  it('starts from the saved preference, or from full volume', () => {
    expect(renderHook(() => useAudioControls(() => null)).result.current.audio).toMatchObject({ volume: 100, isMuted: false })

    writeAudioPreference({ volume: 40, isMuted: true })
    expect(renderHook(() => useAudioControls(() => null)).result.current.audio).toMatchObject({ volume: 40, isMuted: true })
  })

  it('reports whether this device allows setting the level', () => {
    expect(renderHook(() => useAudioControls(() => null)).result.current.audio.canSetVolume).toBe(true)
  })

  it('shows a new level at once, writes it to the player and saves it', async () => {
    const driver = fakeDriver()
    const { result } = renderHook(() => useAudioControls(() => driver))

    await act(async () => {
      result.current.setVolume(35)
    })

    expect(result.current.audio).toMatchObject({ volume: 35, isMuted: false })
    expect(driver.player).toEqual({ volume: 35, isMuted: false })
    expect(readAudioPreference()).toEqual({ volume: 35, isMuted: false })
    expect(result.current.getVolume()).toBe(35)
  })

  it('treats level 0 as muted and any level above 0 as unmuted', async () => {
    const driver = fakeDriver()
    const { result } = renderHook(() => useAudioControls(() => driver))

    await act(async () => result.current.setVolume(0))
    expect(driver.player).toEqual({ volume: 0, isMuted: true })

    await act(async () => result.current.setVolume(20))
    expect(driver.player).toEqual({ volume: 20, isMuted: false })
  })

  it('mutes and unmutes while remembering the level', async () => {
    const driver = fakeDriver({ volume: 70, isMuted: false })
    const { result } = renderHook(() => useAudioControls(() => driver))
    await act(async () => result.current.syncWithPlayer())

    await act(async () => result.current.toggleMute())
    expect(driver.player).toEqual({ volume: 70, isMuted: true })
    expect(result.current.audio).toMatchObject({ volume: 70, isMuted: true })

    await act(async () => result.current.toggleMute())
    expect(driver.player).toEqual({ volume: 70, isMuted: false })
  })

  it('keeps working before the player exists, and the choice is applied when it arrives', async () => {
    let driver: AudioDriver | null = null
    const { result } = renderHook(() => useAudioControls(() => driver))

    await act(async () => result.current.setVolume(30))
    expect(result.current.audio.volume).toBe(30)

    driver = fakeDriver()
    await act(async () => result.current.syncWithPlayer({ applyPreference: true }))
    expect((driver as ReturnType<typeof fakeDriver>).player).toEqual({ volume: 30, isMuted: false })
  })

  it('shows what the player really does when it refuses a change', async () => {
    const driver = fakeDriver({ volume: 100, isMuted: false })
    driver.refuse = true
    const { result } = renderHook(() => useAudioControls(() => driver))

    await act(async () => result.current.setVolume(10))

    expect(result.current.audio).toMatchObject({ volume: 100, isMuted: false })
  })

  it('does not throw when the driver itself throws', async () => {
    const throwing: AudioDriver = {
      read: () => {
        throw new Error('bridge down')
      },
      write: () => {
        throw new Error('bridge down')
      },
    }
    const { result } = renderHook(() => useAudioControls(() => throwing))

    await act(async () => result.current.setVolume(10))
    await act(async () => result.current.syncWithPlayer())

    expect(result.current.audio.volume).toBe(10)
  })

  it('adopts a change the player made on its own (an autoplay policy, the device buttons)', async () => {
    const driver = fakeDriver()
    const { result } = renderHook(() => useAudioControls(() => driver))

    driver.player.isMuted = true
    await act(async () => result.current.syncWithPlayer())

    expect(result.current.audio).toMatchObject({ volume: 100, isMuted: true })
  })

  it('does not save what it only observed: only the listener\'s own choices are remembered', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    const driver = fakeDriver()
    const { result } = renderHook(() => useAudioControls(() => driver))

    driver.player.volume = 12
    await act(async () => result.current.syncWithPlayer())

    expect(setItem).not.toHaveBeenCalled()
    setItem.mockRestore()
  })
})
