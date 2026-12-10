import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import App from '../App'
import { installMockYouTubeApi, type MockYouTubePlayer } from './testHelpers/mockYouTubePlayer'
import { installMockVimeoApi, type MockVimeoPlayer } from './testHelpers/mockVimeoPlayer'
import { STORAGE_KEYS } from '@/constants/theme.constants'

const originalMatchMedia = window.matchMedia

// The slider is inline from 640px; these tests exercise it there (the popover has its own tests)
function useWideViewport() {
  window.matchMedia = ((query: string) => ({
    matches: query === '(min-width: 640px)',
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

let youtubePlayer: MockYouTubePlayer | null = null
let vimeoPlayer: MockVimeoPlayer | null = null

beforeEach(() => {
  window.localStorage.clear()
  window.localStorage.setItem(STORAGE_KEYS.LANGUAGE, '"ar"')
  useWideViewport()
  youtubePlayer = null
  vimeoPlayer = null
  installMockYouTubeApi((player) => {
    youtubePlayer = player
  })
  installMockVimeoApi((player) => {
    vimeoPlayer = player
  })
})

afterEach(() => {
  window.matchMedia = originalMatchMedia
  vi.restoreAllMocks()
})

const getSlider = () => screen.findByRole('slider', { name: 'مستوى الصوت' })

async function loadUrl(url: string) {
  fireEvent.change(screen.getByLabelText('رابط الفيديو'), { target: { value: url } })
  fireEvent.click(screen.getByRole('button', { name: /تشغيل/ }))
  await waitFor(() => expect(screen.getByText(/وضع العرض/)).toBeInTheDocument())
  return getSlider()
}

async function loadLocalVideo() {
  fireEvent.click(screen.getByRole('radio', { name: 'ملف من جهازي' }))
  fireEvent.change(screen.getByLabelText('اختيار ملف فيديو محلي'), {
    target: { files: [new File(['fake video bytes'], 'clip.mp4', { type: 'video/mp4' })] },
  })
  await waitFor(() => expect(screen.getByText(/وضع العرض/)).toBeInTheDocument())
  const video = document.querySelector('video') as HTMLVideoElement
  Object.defineProperty(video, 'duration', { value: 120, configurable: true })
  fireEvent(video, new Event('loadedmetadata'))
  return { video, slider: await getSlider() }
}

describe('volume controls: local video', () => {
  it('sets the element volume from the slider without muting it', async () => {
    render(<App />)
    const { video, slider } = await loadLocalVideo()

    fireEvent.change(slider, { target: { value: '40' } })

    expect(video.volume).toBeCloseTo(0.4)
    expect(video.muted).toBe(false)
    expect(slider).toHaveValue('40')
  })

  it('mutes and unmutes the element, and the button, slider and indicator follow', async () => {
    render(<App />)
    const { video, slider } = await loadLocalVideo()

    fireEvent.click(screen.getByRole('button', { name: 'كتم الصوت' }))
    expect(video.muted).toBe(true)
    expect(slider).toHaveValue('0')
    expect(screen.getByText('صامت')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'تفعيل الصوت' }))
    expect(video.muted).toBe(false)
    expect(slider).toHaveValue('100')
  })

  it('shows a change made outside the control (the element reports volumechange)', async () => {
    render(<App />)
    const { video, slider } = await loadLocalVideo()

    video.volume = 0.2
    fireEvent(video, new Event('volumechange'))

    await waitFor(() => expect(slider).toHaveValue('20'))
  })

  it('moves the slider with the volume keys (the slider used to stay where it was)', async () => {
    render(<App />)
    const { video, slider } = await loadLocalVideo()

    fireEvent.keyDown(window, { key: 'ArrowDown' })
    expect(slider).toHaveValue('90')
    expect(video.volume).toBeCloseTo(0.9)

    fireEvent.keyDown(window, { key: 'ArrowUp' })
    expect(slider).toHaveValue('100')
  })

  it('mutes with the M key and says so on screen', async () => {
    render(<App />)
    const { video } = await loadLocalVideo()

    fireEvent.keyDown(window, { key: 'm' })

    expect(video.muted).toBe(true)
    expect(await screen.findByText('تم كتم الصوت')).toBeInTheDocument()
  })

  it('remembers the level for the next video', async () => {
    const first = render(<App />)
    const { slider } = await loadLocalVideo()
    fireEvent.change(slider, { target: { value: '35' } })
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.AUDIO) ?? 'null')).toEqual({ volume: 35, isMuted: false })
    first.unmount()

    render(<App />)
    const next = await loadLocalVideo()

    expect(next.video.volume).toBeCloseTo(0.35)
    expect(next.slider).toHaveValue('35')
  })

  it('remembers that the sound was muted', async () => {
    const first = render(<App />)
    await loadLocalVideo()
    fireEvent.click(screen.getByRole('button', { name: 'كتم الصوت' }))
    first.unmount()

    render(<App />)
    const next = await loadLocalVideo()

    expect(next.video.muted).toBe(true)
    expect(screen.getByRole('button', { name: 'تفعيل الصوت' })).toBeInTheDocument()
  })

  it('ignores a corrupt saved preference and starts at full volume', async () => {
    window.localStorage.setItem(STORAGE_KEYS.AUDIO, '{"volume":"loud"')
    render(<App />)
    const { video, slider } = await loadLocalVideo()
    expect(slider).toHaveValue('100')
    expect(video.muted).toBe(false)
  })
})

describe('volume controls: YouTube', () => {
  it('sends the level and the mute state to the player', async () => {
    render(<App />)
    const slider = await loadUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')

    fireEvent.change(slider, { target: { value: '55' } })
    expect(youtubePlayer?.getAudio()).toEqual({ volume: 55, muted: false })

    fireEvent.click(screen.getByRole('button', { name: 'كتم الصوت' }))
    expect(youtubePlayer?.getAudio().muted).toBe(true)
    expect(slider).toHaveValue('0')

    fireEvent.change(slider, { target: { value: '30' } })
    expect(youtubePlayer?.getAudio()).toEqual({ volume: 30, muted: false })
  })

  it('applies the saved level when the player becomes ready', async () => {
    window.localStorage.setItem(STORAGE_KEYS.AUDIO, JSON.stringify({ volume: 25, isMuted: false }))
    render(<App />)
    const slider = await loadUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')

    await waitFor(() => expect(youtubePlayer?.getAudio().volume).toBe(25))
    expect(slider).toHaveValue('25')
  })

  it('notices a video that starts muted because of the browser autoplay policy', async () => {
    render(<App />)
    await loadUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')

    youtubePlayer?.simulateAutoplayMute()
    fireEvent.keyDown(window, { key: ' ' })

    expect(await screen.findByRole('button', { name: 'تفعيل الصوت' })).toBeInTheDocument()
  })
})

describe('volume controls: Vimeo', () => {
  it('sends the level on the 0-1 scale and the mute state to the player', async () => {
    render(<App />)
    const slider = await loadUrl('https://vimeo.com/76979871')

    fireEvent.change(slider, { target: { value: '60' } })
    await waitFor(() => expect(vimeoPlayer?.getAudio()).toEqual({ volume: 0.6, muted: false }))
  })

  it('unmutes when a level is chosen while muted (Vimeo keeps the player muted otherwise)', async () => {
    render(<App />)
    const slider = await loadUrl('https://vimeo.com/76979871')

    fireEvent.click(screen.getByRole('button', { name: 'كتم الصوت' }))
    await waitFor(() => expect(vimeoPlayer?.getAudio().muted).toBe(true))

    fireEvent.change(slider, { target: { value: '40' } })
    await waitFor(() => expect(vimeoPlayer?.getAudio()).toEqual({ volume: 0.4, muted: false }))
    expect(screen.getByRole('button', { name: 'كتم الصوت' })).toBeInTheDocument()
  })

  it('follows a change made outside the app (volumechange)', async () => {
    render(<App />)
    const slider = await loadUrl('https://vimeo.com/76979871')

    vimeoPlayer?.simulateExternalVolumeChange(0.2, false)

    await waitFor(() => expect(slider).toHaveValue('20'))
  })

  it('goes back to what the player really does when it refuses the change, without crashing', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<App />)
    const slider = await loadUrl('https://vimeo.com/76979871')
    vimeoPlayer?.rejectAudioChanges()

    fireEvent.change(slider, { target: { value: '10' } })

    await waitFor(() => expect(slider).toHaveValue('100'))
    expect(screen.queryByText('حدث خطأ غير متوقع')).not.toBeInTheDocument()
    errorSpy.mockRestore()
  })
})
