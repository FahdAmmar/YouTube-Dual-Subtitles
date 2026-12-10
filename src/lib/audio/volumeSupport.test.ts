import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { isVolumeAdjustable, resetVolumeSupportProbe } from './volumeSupport'

beforeEach(() => {
  resetVolumeSupportProbe()
})

afterEach(() => {
  vi.restoreAllMocks()
  resetVolumeSupportProbe()
})

describe('isVolumeAdjustable', () => {
  it('is true when a written volume reads back', () => {
    vi.spyOn(document, 'createElement').mockImplementation((() => ({ volume: 1 })) as never)
    expect(isVolumeAdjustable()).toBe(true)
  })

  it('is false on a device that ignores volume writes (iOS Safari always reads 1)', () => {
    vi.spyOn(document, 'createElement').mockImplementation((() => ({
      get volume() {
        return 1
      },
      set volume(_value: number) {},
    })) as never)
    expect(isVolumeAdjustable()).toBe(false)
  })

  it('assumes the volume is adjustable when the probe itself cannot run', () => {
    vi.spyOn(document, 'createElement').mockImplementation((() => {
      throw new Error('no media element')
    }) as never)
    expect(isVolumeAdjustable()).toBe(true)
  })

  it('measures once and remembers the answer', () => {
    const spy = vi.spyOn(document, 'createElement').mockImplementation((() => ({ volume: 1 })) as never)
    isVolumeAdjustable()
    isVolumeAdjustable()
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
