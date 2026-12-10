import { describe, expect, it } from 'vitest'
import { describeYouTubeError } from './youtubeErrors'

/**
 * The codes are the ones in the official IFrame Player API reference (onError):
 * 2 invalid parameter, 5 HTML5 player error, 100 not found / private, 101 and 150 embedding disabled,
 * 153 missing HTTP Referer or other client identification.
 */
describe('describeYouTubeError', () => {
  it.each([
    [2, 'video.error.youtube.invalidId'],
    [5, 'video.error.youtube.html5'],
    [100, 'video.error.youtube.notFound'],
    [101, 'video.error.youtube.embedDisabled'],
    [150, 'video.error.youtube.embedDisabled'],
    [153, 'video.error.youtube.referer'],
  ] as const)('maps code %i to %s and keeps the code', (code, messageKey) => {
    expect(describeYouTubeError(code)).toEqual({ code, messageKey })
  })

  it('treats 101 and 150 as the same restriction, but 153 as a different problem', () => {
    expect(describeYouTubeError(150).messageKey).toBe(describeYouTubeError(101).messageKey)
    expect(describeYouTubeError(153).messageKey).not.toBe(describeYouTubeError(101).messageKey)
  })

  it('keeps an unknown numeric code and shows the generic message for it', () => {
    expect(describeYouTubeError(2000)).toEqual({ code: 2000, messageKey: 'video.error.youtube.unknown' })
  })

  it.each([[undefined], [null], ['153'], [Number.NaN], [{}]])(
    'does not invent a code when the event carries %j',
    (payload) => {
      expect(describeYouTubeError(payload)).toEqual({ code: null, messageKey: 'video.error.youtube.unknown' })
    },
  )
})
