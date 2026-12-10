import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The loader keeps its in-flight promise in module state, so each test imports a fresh copy. jsdom never fetches the
 * script, so a test plays the part of the network: it fires the script's `error` event or YouTube's global
 * `onYouTubeIframeAPIReady` callback itself.
 */
async function freshLoader() {
  vi.resetModules()
  return import('./loadYouTubeIframeAPI')
}

const apiScripts = () => Array.from(document.querySelectorAll<HTMLScriptElement>('script#youtube-iframe-api'))
const youtubeCallsReady = () => window.onYouTubeIframeAPIReady?.()

beforeEach(() => {
  document.head.innerHTML = ''
  delete window.YT
  delete window.onYouTubeIframeAPIReady
})

afterEach(() => {
  vi.useRealTimers()
})

describe('loadYouTubeIframeAPI', () => {
  it('injects the official iframe_api script once, however many callers ask at the same time', async () => {
    const { loadYouTubeIframeAPI } = await freshLoader()

    const first = loadYouTubeIframeAPI()
    const second = loadYouTubeIframeAPI()

    expect(second).toBe(first)
    expect(apiScripts()).toHaveLength(1)
    expect(apiScripts()[0]?.src).toBe('https://www.youtube.com/iframe_api')

    youtubeCallsReady()
    await expect(first).resolves.toBeUndefined()
  })

  it('resolves at once, without a script, when the API is already on the page', async () => {
    const { loadYouTubeIframeAPI } = await freshLoader()
    window.YT = { Player: class {} as never }

    await expect(loadYouTubeIframeAPI()).resolves.toBeUndefined()
    expect(apiScripts()).toHaveLength(0)
  })

  it('keeps a callback another script registered, instead of replacing it', async () => {
    const { loadYouTubeIframeAPI } = await freshLoader()
    const registeredBefore = vi.fn()
    window.onYouTubeIframeAPIReady = registeredBefore

    const loading = loadYouTubeIframeAPI()
    youtubeCallsReady()
    await loading

    expect(registeredBefore).toHaveBeenCalledTimes(1)
  })

  it('rejects when the script cannot be loaded, and a later call loads a fresh script', async () => {
    const { loadYouTubeIframeAPI } = await freshLoader()

    const failed = loadYouTubeIframeAPI()
    const failedScript = apiScripts()[0]
    failedScript?.dispatchEvent(new Event('error'))
    await expect(failed).rejects.toThrow()

    // The failed <script> must not stay behind: a retry that finds it would wait for a callback that never comes
    expect(apiScripts()).toHaveLength(0)

    const retry = loadYouTubeIframeAPI()
    expect(apiScripts()).toHaveLength(1)
    expect(apiScripts()[0]).not.toBe(failedScript)

    youtubeCallsReady()
    await expect(retry).resolves.toBeUndefined()
  })

  it('gives up when the script loads but the player code never reports ready, and can be retried', async () => {
    vi.useFakeTimers()
    const { loadYouTubeIframeAPI, YOUTUBE_API_TIMEOUT_MS } = await freshLoader()

    let outcome: 'pending' | 'resolved' | 'rejected' = 'pending'
    void loadYouTubeIframeAPI().then(
      () => (outcome = 'resolved'),
      () => (outcome = 'rejected'),
    )
    // iframe_api ran and announced itself, but the player script it injects never arrived
    window.YT = { loading: 1 } as unknown as Window['YT']

    await vi.advanceTimersByTimeAsync(YOUTUBE_API_TIMEOUT_MS + 1)

    expect(outcome).toBe('rejected')
    expect(apiScripts()).toHaveLength(0)
    // A half-initialised YT object would make every retry skip the work: iframe_api sees it and does nothing
    expect(window.YT).toBeUndefined()

    const retry = loadYouTubeIframeAPI()
    expect(apiScripts()).toHaveLength(1)
    youtubeCallsReady()
    await expect(retry).resolves.toBeUndefined()
  })
})
