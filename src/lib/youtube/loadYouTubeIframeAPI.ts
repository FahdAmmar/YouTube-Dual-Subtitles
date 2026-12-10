/**
 * Loads the YouTube IFrame Player API lazily, once, and safely to retry.
 *
 * The IFrame API needs no API key for playing and controlling a video, so the app stays fully client-side.
 *
 * Loading is two steps on YouTube's side: `iframe_api` (the script this file adds) injects the real player code,
 * and that code calls the global `onYouTubeIframeAPIReady` when it is done. Either step can fail without the
 * other noticing (a blocked request, a stalled connection), so a failed attempt is cleaned up completely:
 * the dead <script> is removed, the global callback is put back, and a half-initialised `window.YT` (one that
 * never got `Player`) is dropped. Without that, a retry would find the dead script or the half-built object,
 * skip the work, and wait for a callback that can never come.
 */

/** How long to wait for the player code after the script was added; a connection that stalls does not hang the screen */
export const YOUTUBE_API_TIMEOUT_MS = 20_000

const SCRIPT_ID = 'youtube-iframe-api'
const SCRIPT_SRC = 'https://www.youtube.com/iframe_api'

let apiReadyPromise: Promise<void> | null = null

export function loadYouTubeIframeAPI(): Promise<void> {
  // Already loaded (for example when the user opens a second video)
  if (window.YT?.Player) {
    return Promise.resolve()
  }

  // Concurrent callers share one attempt, so the script is never injected twice
  if (apiReadyPromise) {
    return apiReadyPromise
  }

  apiReadyPromise = new Promise<void>((resolve, reject) => {
    // A script left by an earlier attempt that never finished cannot be trusted to call back
    document.getElementById(SCRIPT_ID)?.remove()

    const previousCallback = window.onYouTubeIframeAPIReady
    const script = document.createElement('script')
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    // YouTube calls this when the player code is ready. Whoever registered a callback before us still gets called.
    const onReady = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve()
      previousCallback?.()
    }

    const fail = (reason: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      script.remove()
      if (window.onYouTubeIframeAPIReady === onReady) {
        if (previousCallback) window.onYouTubeIframeAPIReady = previousCallback
        else delete window.onYouTubeIframeAPIReady
      }
      if (window.YT && !window.YT.Player) delete window.YT
      apiReadyPromise = null
      reject(new Error(reason))
    }

    script.id = SCRIPT_ID
    script.src = SCRIPT_SRC
    script.async = true
    script.onerror = () => fail('The YouTube IFrame API script could not be loaded')

    window.onYouTubeIframeAPIReady = onReady
    timer = setTimeout(() => fail('The YouTube player code did not become ready in time'), YOUTUBE_API_TIMEOUT_MS)
    document.head.appendChild(script)
  })

  return apiReadyPromise
}
