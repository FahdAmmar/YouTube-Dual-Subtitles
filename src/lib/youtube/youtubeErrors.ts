import type { MessageKey } from '@/lib/i18n/runtime'

/**
 * What the YouTube IFrame Player API reports through `onError` (`event.data`), from the official reference:
 *
 *    2  the request contains an invalid parameter value (for example a malformed video ID)
 *    5  the content cannot be played by an HTML5 player, or another HTML5 player error occurred
 *  100  the video was not found: removed, or marked private
 *  101  the owner does not allow the video to be played in embedded players
 *  150  the same as 101, in disguise
 *  153  the request has no HTTP Referer header or equivalent API client identification
 *
 * 153 is not an embedding ban: it is about how THIS page talks to YouTube, so it gets its own message.
 */
const MESSAGE_BY_CODE: Record<number, MessageKey> = {
  2: 'video.error.youtube.invalidId',
  5: 'video.error.youtube.html5',
  100: 'video.error.youtube.notFound',
  101: 'video.error.youtube.embedDisabled',
  150: 'video.error.youtube.embedDisabled',
  153: 'video.error.youtube.referer',
}

export interface YouTubeErrorDescription {
  /** The code YouTube sent, kept for diagnostics; null when the event carried no usable number */
  code: number | null
  messageKey: MessageKey
}

export function describeYouTubeError(payload: unknown): YouTubeErrorDescription {
  const code = typeof payload === 'number' && Number.isFinite(payload) ? payload : null
  const messageKey = (code !== null ? MESSAGE_BY_CODE[code] : undefined) ?? 'video.error.youtube.unknown'
  return { code, messageKey }
}
