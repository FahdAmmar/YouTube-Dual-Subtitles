import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from '../App'
import { translate, translateIn } from '@/lib/i18n/runtime'
import { installFakeYouTubeApi, type FakeYouTubePlayer } from './testHelpers/fakeYouTubeApi'

let players: FakeYouTubePlayer[]

beforeEach(() => {
  ;({ players } = installFakeYouTubeApi())
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

function submitUrl(url: string) {
  fireEvent.change(screen.getByLabelText('رابط الفيديو'), { target: { value: url } })
  fireEvent.click(screen.getByRole('button', { name: /تشغيل/ }))
}

describe('pasting a YouTube URL', () => {
  it.each([
    ['https://www.youtube.com/watch?v=M7lc1UVf-VE'],
    ['https://youtu.be/M7lc1UVf-VE'],
    ['https://www.youtube.com/embed/M7lc1UVf-VE'],
    ['M7lc1UVf-VE'],
  ])('accepts %s and builds a player for the right video', async (url) => {
    render(<App />)

    submitUrl(url)

    await waitFor(() => expect(players).toHaveLength(1))
    expect(players[0]?.options.videoId).toBe('M7lc1UVf-VE')
    expect(document.querySelectorAll('iframe')).toHaveLength(1)
  })

  it('reaches a playable state: the custom controls appear once YouTube reports ready, and play reaches the player', async () => {
    render(<App />)
    submitUrl('https://www.youtube.com/watch?v=M7lc1UVf-VE')
    await waitFor(() => expect(players).toHaveLength(1))

    act(() => players[0]?.emitReady())
    fireEvent.click(await screen.findByRole('button', { name: 'تشغيل' }))

    expect(players[0]?.playCalls).toBe(1)
  })

  it('refuses a link that is not a YouTube link, without building any player', async () => {
    render(<App />)

    submitUrl('https://example.com/watch?v=M7lc1UVf-VE')

    expect(await screen.findByText(translate('video.form.invalidUrl'))).toBeInTheDocument()
    expect(players).toHaveLength(0)
  })

  it('shows the Referer problem (error 153) with its code, not the generic "unavailable" message', async () => {
    render(<App />)
    submitUrl('https://www.youtube.com/watch?v=M7lc1UVf-VE')
    await waitFor(() => expect(players).toHaveLength(1))

    act(() => players[0]?.emitError(153))

    expect(await screen.findByText(translateIn('ar', 'video.error.youtube.referer'))).toBeInTheDocument()
    expect(screen.getByText('153')).toBeInTheDocument()
  })
})
