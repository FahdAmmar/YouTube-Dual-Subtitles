import { describe, it, expect, vi } from 'vitest'
import { createMediaElementDriver, createVimeoDriver, createYouTubeDriver } from './audioDrivers'

describe('media element driver (local video)', () => {
  it('writes the level on the 0-1 scale and the mute flag', () => {
    const video = { volume: 1, muted: false } as HTMLMediaElement
    const driver = createMediaElementDriver(video)
    expect(driver.write({ volume: 40, isMuted: false })).toBe(true)
    expect(video.volume).toBe(0.4)
    expect(video.muted).toBe(false)
    expect(driver.write({ volume: 40, isMuted: true })).toBe(true)
    expect(video.muted).toBe(true)
  })

  it('reads the level back on the 0-100 scale', async () => {
    const video = { volume: 0.25, muted: true } as HTMLMediaElement
    expect(await createMediaElementDriver(video).read()).toEqual({ volume: 25, isMuted: true })
  })

  it('reports a refused write and an unreadable element instead of throwing', async () => {
    const broken = {
      get volume(): number {
        throw new Error('detached')
      },
      set volume(_value: number) {
        throw new Error('detached')
      },
      muted: false,
    } as unknown as HTMLMediaElement
    const driver = createMediaElementDriver(broken)
    expect(driver.write({ volume: 10, isMuted: false })).toBe(false)
    expect(await driver.read()).toBeNull()
  })
})

describe('YouTube driver', () => {
  function fakePlayer(volume = 100, muted = false) {
    const player = {
      volume,
      muted,
      setVolume: vi.fn((value: number) => {
        player.volume = value
      }),
      mute: vi.fn(() => {
        player.muted = true
      }),
      unMute: vi.fn(() => {
        player.muted = false
      }),
      getVolume: () => player.volume,
      isMuted: () => player.muted,
    }
    return player
  }

  it('sets the level and then the mute state', () => {
    const player = fakePlayer()
    const driver = createYouTubeDriver(player)
    expect(driver.write({ volume: 30, isMuted: true })).toBe(true)
    expect(player.setVolume).toHaveBeenCalledWith(30)
    expect(player.mute).toHaveBeenCalled()
    expect(driver.write({ volume: 30, isMuted: false })).toBe(true)
    expect(player.unMute).toHaveBeenCalled()
  })

  it('reads the level and the mute flag from the player', async () => {
    expect(await createYouTubeDriver(fakePlayer(55, true)).read()).toEqual({ volume: 55, isMuted: true })
  })

  it('survives a player whose postMessage bridge is down', async () => {
    const dead = {
      setVolume: () => {
        throw new Error('bridge down')
      },
      mute: () => {},
      unMute: () => {},
      getVolume: () => {
        throw new Error('bridge down')
      },
      isMuted: () => false,
    }
    const driver = createYouTubeDriver(dead)
    expect(driver.write({ volume: 10, isMuted: false })).toBe(false)
    expect(await driver.read()).toBeNull()
  })
})

describe('Vimeo driver', () => {
  function fakePlayer() {
    const player = {
      volume: 1,
      muted: false,
      getVolume: () => Promise.resolve(player.volume),
      getMuted: () => Promise.resolve(player.muted),
      setVolume: vi.fn((value: number) => {
        player.volume = value
        return Promise.resolve(value)
      }),
      setMuted: vi.fn((value: boolean) => {
        player.muted = value
        return Promise.resolve(value)
      }),
    }
    return player
  }

  it('writes the level on the 0-1 scale and then sets the mute state explicitly', async () => {
    const player = fakePlayer()
    const driver = createVimeoDriver(player)
    expect(await driver.write({ volume: 60, isMuted: false })).toBe(true)
    expect(player.setVolume).toHaveBeenCalledWith(0.6)
    expect(player.setMuted).toHaveBeenCalledWith(false)
  })

  it('unmutes when a level is chosen while muted (Vimeo does not do it by itself)', async () => {
    const player = fakePlayer()
    player.muted = true
    expect(await createVimeoDriver(player).write({ volume: 20, isMuted: false })).toBe(true)
    expect(player.muted).toBe(false)
  })

  it('reads both values back on the 0-100 scale', async () => {
    const player = fakePlayer()
    player.volume = 0.35
    player.muted = true
    expect(await createVimeoDriver(player).read()).toEqual({ volume: 35, isMuted: true })
  })

  it('reports a rejected write and a failed read instead of throwing', async () => {
    const rejecting = {
      getVolume: () => Promise.reject(new Error('unsupported')),
      getMuted: () => Promise.reject(new Error('unsupported')),
      setVolume: () => Promise.reject(new Error('unsupported')),
      setMuted: () => Promise.reject(new Error('unsupported')),
    }
    const driver = createVimeoDriver(rejecting)
    expect(await driver.write({ volume: 10, isMuted: false })).toBe(false)
    expect(await driver.read()).toBeNull()
  })
})
