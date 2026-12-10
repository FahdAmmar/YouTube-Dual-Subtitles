import { StrictMode } from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { useYouTubePlayer } from '@/hooks/useYouTubePlayer'
import { YouTubePlayerView } from '@/components/video/YouTubePlayerView'
import { translateIn, type MessageKey } from '@/lib/i18n/runtime'
import { installFakeYouTubeApi, type FakeYouTubePlayer } from './testHelpers/fakeYouTubeApi'

/** The real hook with the real view, which renders the element the YouTube API will replace */
function Harness({ videoId }: { videoId: string | null }) {
  const player = useYouTubePlayer(videoId)
  return (
    <>
      <p data-testid="container-id">{player.containerId}</p>
      <p data-testid="ready">{String(player.isReady)}</p>
      <YouTubePlayerView
        containerId={player.containerId}
        isReady={player.isReady}
        loadError={player.loadError}
        loadErrorCode={player.loadErrorCode}
      />
    </>
  )
}

const TEST_VIDEO = 'M7lc1UVf-VE' // the video Google's own documentation uses
const OTHER_VIDEO = 'dQw4w9WgXcQ'
const text = (key: MessageKey) => translateIn('ar', key)
const containerElement = () => document.getElementById(screen.getByTestId('container-id').textContent ?? '')

let players: FakeYouTubePlayer[]

beforeEach(() => {
  ;({ players } = installFakeYouTubeApi())
  // The hook reports failures on the development console; a test that causes one on purpose keeps the output clean
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  document.head.innerHTML = ''
  delete window.YT
  delete window.onYouTubeIframeAPIReady
})

describe('YouTube player creation', () => {
  it('builds the player inside the element React rendered, which stays in the page', async () => {
    render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(players).toHaveLength(1))
    const [player] = players

    expect(player?.options.videoId).toBe(TEST_VIDEO)
    // The API replaces whatever element it is given. If that is the element React rendered, React's node is
    // detached and a later player has nothing to attach to, so the player must be built in a child of it.
    expect(containerElement()?.contains(player?.iframe ?? null)).toBe(true)
    expect(player?.iframe.getAttribute('src')).toMatch(/^https:\/\/www\.youtube\.com\/embed\/M7lc1UVf-VE\?/)
  })

  it('reports ready only when YouTube says so', async () => {
    render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(players).toHaveLength(1))
    expect(screen.getByTestId('ready')).toHaveTextContent('false')

    act(() => players[0]?.emitReady())

    expect(screen.getByTestId('ready')).toHaveTextContent('true')
  })

  it('tells the player which page embeds it, so YouTube gets the client identification it requires', async () => {
    render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(players).toHaveLength(1))

    expect(players[0]?.options.playerVars?.origin).toBe(window.location.origin)
    expect(players[0]?.iframe.getAttribute('src')).toContain(`origin=${encodeURIComponent(window.location.origin)}`)
  })

  it('passes only the constructor options the IFrame API reference documents', async () => {
    render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(players).toHaveLength(1))

    // videoId, playerVars and events are documented; `host` is not, so it must not creep back in
    expect(Object.keys(players[0]?.options ?? {}).sort()).toEqual(['events', 'playerVars', 'videoId'])
  })

  it('creates nothing when the screen is left before the API is ready', async () => {
    const { unmount } = render(<Harness videoId={TEST_VIDEO} />)
    unmount()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(players).toHaveLength(0)
    expect(document.querySelectorAll('iframe')).toHaveLength(0)
  })

  it('creates a single player when React mounts the effect twice (Strict Mode)', async () => {
    render(
      <StrictMode>
        <Harness videoId={TEST_VIDEO} />
      </StrictMode>,
    )
    await waitFor(() => expect(players).toHaveLength(1))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(players).toHaveLength(1)
    expect(document.querySelectorAll('iframe')).toHaveLength(1)
    expect(players[0]?.destroyCalls).toBe(0)
  })

  it('destroys the player and leaves no iframe behind when the screen unmounts', async () => {
    const { unmount } = render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(players).toHaveLength(1))

    unmount()

    expect(players[0]?.destroyCalls).toBe(1)
    expect(document.querySelectorAll('iframe')).toHaveLength(0)
  })

  it('switching to another video destroys the previous player and builds the next one in the same place', async () => {
    const { rerender } = render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(players).toHaveLength(1))
    const [first] = players

    rerender(<Harness videoId={OTHER_VIDEO} />)

    // destroy() removes the iframe, and with it the element the API had replaced: the next player needs a new one
    await waitFor(() => expect(players).toHaveLength(2))
    const second = players[1]
    expect(first?.destroyCalls).toBe(1)
    expect(first?.iframe.isConnected).toBe(false)
    expect(second?.options.videoId).toBe(OTHER_VIDEO)
    expect(second?.iframe.getAttribute('src')).toContain(`/embed/${OTHER_VIDEO}?`)
    expect(containerElement()?.contains(second?.iframe ?? null)).toBe(true)
    expect(document.querySelectorAll('iframe')).toHaveLength(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('YouTube player errors', () => {
  it.each([
    [2, 'video.error.youtube.invalidId'],
    [5, 'video.error.youtube.html5'],
    [100, 'video.error.youtube.notFound'],
    [101, 'video.error.youtube.embedDisabled'],
    [150, 'video.error.youtube.embedDisabled'],
    [153, 'video.error.youtube.referer'],
    [2000, 'video.error.youtube.unknown'],
  ] as const)('shows the message for error %i together with the original code', async (code, key) => {
    render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(players).toHaveLength(1))

    act(() => players[0]?.emitError(code))

    expect(screen.getByRole('alert')).toHaveTextContent(text(key))
    expect(screen.getByText(String(code))).toBeInTheDocument()
  })

  it('does not blame embedding for a missing Referer (153), nor the Referer for an embedding ban (101)', async () => {
    render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(players).toHaveLength(1))

    act(() => players[0]?.emitError(153))
    const forMissingReferer = screen.getByRole('alert').textContent

    act(() => players[0]?.emitError(101))
    const forEmbeddingBan = screen.getByRole('alert').textContent

    expect(forMissingReferer).not.toEqual(forEmbeddingBan)
  })

  it('reports a failure while building the player as a player problem, not as a lost connection', async () => {
    window.YT = {
      Player: class {
        constructor() {
          throw new TypeError('constructor failed')
        }
      } as never,
    }
    render(<Harness videoId={TEST_VIDEO} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(text('video.error.youtube.init'))
    expect(screen.queryByText(text('video.error.youtube.apiLoad'))).not.toBeInTheDocument()
  })

  it('reports a script that cannot be loaded as a loading problem, and the next attempt loads a fresh script', async () => {
    delete window.YT
    const first = render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(document.querySelector('script#youtube-iframe-api')).not.toBeNull())
    const failedScript = document.querySelector('script#youtube-iframe-api')

    failedScript?.dispatchEvent(new Event('error'))

    expect(await screen.findByRole('alert')).toHaveTextContent(text('video.error.youtube.apiLoad'))
    first.unmount()

    // Opening a video again must try again. Waiting on the script that already failed would never end.
    render(<Harness videoId={TEST_VIDEO} />)
    await waitFor(() => expect(document.querySelectorAll('script#youtube-iframe-api')).toHaveLength(1))
    expect(document.querySelector('script#youtube-iframe-api')).not.toBe(failedScript)

    const fresh = installFakeYouTubeApi()
    act(() => window.onYouTubeIframeAPIReady?.())
    await waitFor(() => expect(fresh.players).toHaveLength(1))
  })
})
