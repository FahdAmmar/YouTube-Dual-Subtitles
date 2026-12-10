import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readAudioPreference, writeAudioPreference } from './audioPreference'
import { STORAGE_KEYS } from '@/constants/theme.constants'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('audio preference', () => {
  it('is null before anything is saved', () => {
    expect(readAudioPreference()).toBeNull()
  })

  it('round-trips the level and the mute switch', () => {
    writeAudioPreference({ volume: 35, isMuted: true })
    expect(readAudioPreference()).toEqual({ volume: 35, isMuted: true })
    writeAudioPreference({ volume: 80, isMuted: false })
    expect(readAudioPreference()).toEqual({ volume: 80, isMuted: false })
  })

  it('stores only the two known fields under its own key', () => {
    writeAudioPreference({ volume: 35, isMuted: false })
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.AUDIO) ?? 'null')).toEqual({ volume: 35, isMuted: false })
  })

  it('ignores corrupt data instead of throwing, and clamps an out-of-range level', () => {
    for (const raw of ['not json', '5', 'null', '{"volume":"loud"}', '']) {
      window.localStorage.setItem(STORAGE_KEYS.AUDIO, raw)
      expect(readAudioPreference()).toBeNull()
    }
    window.localStorage.setItem(STORAGE_KEYS.AUDIO, '{"volume":900}')
    expect(readAudioPreference()).toEqual({ volume: 100, isMuted: false })
  })

  it('does not throw when storage refuses the write or the read', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(() => writeAudioPreference({ volume: 10, isMuted: false })).not.toThrow()
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(readAudioPreference()).toBeNull()
  })
})
