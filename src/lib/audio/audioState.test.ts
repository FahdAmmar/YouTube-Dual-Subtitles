import { describe, it, expect } from 'vitest'
import {
  DEFAULT_AUDIO_STATE,
  UNMUTE_FALLBACK_VOLUME,
  VOLUME_STEP,
  areSameAudioState,
  clampVolume,
  effectiveVolume,
  fromUnitVolume,
  normalizeAudioState,
  toUnitVolume,
  toggledMute,
  withVolume,
} from './audioState'

describe('clampVolume', () => {
  it('keeps a whole number between 0 and 100', () => {
    expect(clampVolume(42.6)).toBe(43)
    expect(clampVolume(-5)).toBe(0)
    expect(clampVolume(250)).toBe(100)
    expect(clampVolume(0)).toBe(0)
  })

  it('turns anything that is not a finite number into the default level', () => {
    expect(clampVolume(Number.NaN)).toBe(DEFAULT_AUDIO_STATE.volume)
    expect(clampVolume(Number.POSITIVE_INFINITY)).toBe(DEFAULT_AUDIO_STATE.volume)
  })
})

describe('withVolume', () => {
  it('unmutes at any audible level', () => {
    expect(withVolume(30)).toEqual({ volume: 30, isMuted: false })
  })

  it('treats level 0 as muted', () => {
    expect(withVolume(0)).toEqual({ volume: 0, isMuted: true })
  })

  it('clamps out-of-range input', () => {
    expect(withVolume(140)).toEqual({ volume: 100, isMuted: false })
    expect(withVolume(-3)).toEqual({ volume: 0, isMuted: true })
  })

  it('steps by 10 so the volume keys move in tidy increments', () => {
    expect(VOLUME_STEP).toBe(10)
    expect(withVolume(95 + VOLUME_STEP).volume).toBe(100)
  })
})

describe('toggledMute', () => {
  it('mutes while keeping the level, so unmuting returns to it', () => {
    const muted = toggledMute({ volume: 70, isMuted: false })
    expect(muted).toEqual({ volume: 70, isMuted: true })
    expect(toggledMute(muted)).toEqual({ volume: 70, isMuted: false })
  })

  it('unmutes to a comfortable level when the level was dragged to 0, instead of staying silent', () => {
    expect(toggledMute({ volume: 0, isMuted: true })).toEqual({ volume: UNMUTE_FALLBACK_VOLUME, isMuted: false })
    expect(toggledMute({ volume: 0, isMuted: false })).toEqual({ volume: UNMUTE_FALLBACK_VOLUME, isMuted: false })
  })
})

describe('effectiveVolume', () => {
  it('is what the listener hears: 0 while muted', () => {
    expect(effectiveVolume({ volume: 80, isMuted: true })).toBe(0)
    expect(effectiveVolume({ volume: 80, isMuted: false })).toBe(80)
  })
})

describe('unit conversion', () => {
  it('converts between the 0-100 scale and the 0-1 scale of <video> and Vimeo', () => {
    expect(toUnitVolume(50)).toBe(0.5)
    expect(toUnitVolume(150)).toBe(1)
    expect(fromUnitVolume(0.25)).toBe(25)
    expect(fromUnitVolume(1)).toBe(100)
    expect(fromUnitVolume(-1)).toBe(0)
  })
})

describe('normalizeAudioState', () => {
  it('accepts a valid state and clamps its level', () => {
    expect(normalizeAudioState({ volume: 35, isMuted: true })).toEqual({ volume: 35, isMuted: true })
    expect(normalizeAudioState({ volume: 500, isMuted: false })).toEqual({ volume: 100, isMuted: false })
  })

  it('treats a missing or non-boolean mute flag as not muted', () => {
    expect(normalizeAudioState({ volume: 35 })).toEqual({ volume: 35, isMuted: false })
    expect(normalizeAudioState({ volume: 35, isMuted: 'yes' })).toEqual({ volume: 35, isMuted: false })
  })

  it('rejects data without a usable level', () => {
    for (const raw of [null, undefined, 5, 'x', [], {}, { volume: '50' }, { volume: Number.NaN }]) {
      expect(normalizeAudioState(raw)).toBeNull()
    }
  })
})

describe('areSameAudioState', () => {
  it('compares both fields', () => {
    expect(areSameAudioState({ volume: 1, isMuted: false }, { volume: 1, isMuted: false })).toBe(true)
    expect(areSameAudioState({ volume: 1, isMuted: false }, { volume: 1, isMuted: true })).toBe(false)
    expect(areSameAudioState({ volume: 1, isMuted: false }, { volume: 2, isMuted: false })).toBe(false)
  })
})
