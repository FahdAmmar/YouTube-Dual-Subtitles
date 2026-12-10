import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import App from '../App'
import { installMockYouTubeApi } from './testHelpers/mockYouTubePlayer'
import { STORAGE_KEYS } from '@/constants/theme.constants'

beforeEach(() => {
  window.localStorage.clear()
  installMockYouTubeApi()
})

const switchToEnglish = () => fireEvent.click(screen.getByRole('button', { name: 'English' }))
const switchToArabic = () => fireEvent.click(screen.getByRole('button', { name: 'العربية' }))

async function loadLocalVideo() {
  fireEvent.click(screen.getByRole('radio', { name: 'ملف من جهازي' }))
  fireEvent.change(screen.getByLabelText('اختيار ملف فيديو محلي'), {
    target: { files: [new File(['fake video bytes'], 'clip.mp4', { type: 'video/mp4' })] },
  })
  await waitFor(() => expect(screen.getByText(/وضع العرض/)).toBeInTheDocument())
  const video = document.querySelector('video') as HTMLVideoElement
  Object.defineProperty(video, 'duration', { value: 120, configurable: true })
  fireEvent(video, new Event('loadedmetadata'))
  await screen.findByRole('button', { name: 'تشغيل' })
}

describe('interface language: switching', () => {
  it('starts in Arabic, right-to-left', () => {
    render(<App />)
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
    expect(screen.getByText('مترجم يوتيوب المزدوج')).toBeInTheDocument()
  })

  it('switches to English at once: text, language, direction and page title, without a reload', async () => {
    render(<App />)
    switchToEnglish()

    expect(await screen.findByText('YouTube Dual Subtitles')).toBeInTheDocument()
    expect(screen.queryByText('مترجم يوتيوب المزدوج')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Video link')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.title).toMatch(/^YouTube Dual Subtitles/)
  })

  it('switches back to Arabic and to right-to-left', async () => {
    render(<App />)
    switchToEnglish()
    await screen.findByText('YouTube Dual Subtitles')

    switchToArabic()

    expect(await screen.findByText('مترجم يوتيوب المزدوج')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('translates an error message that is already on screen', async () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('رابط الفيديو'), { target: { value: 'https://example.com/nope' } })
    fireEvent.click(screen.getByRole('button', { name: /تشغيل/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('الرجاء إدخال رابط يوتيوب أو Vimeo صالح')

    switchToEnglish()

    expect(await screen.findByText('Please enter a valid YouTube or Vimeo link')).toBeInTheDocument()
  })

  it('translates the watch screen, including controls named for screen readers', async () => {
    render(<App />)
    await loadLocalVideo()
    switchToEnglish()

    expect(await screen.findByRole('button', { name: 'Play' })).toBeInTheDocument()
    expect(screen.getByText('Display mode')).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Current playback position' })).toBeInTheDocument()
    expect(screen.queryByText(/وضع العرض/)).not.toBeInTheDocument()
  })

  it('offers the language choice in the settings panel too', async () => {
    render(<App />)
    await loadLocalVideo()
    fireEvent.click(screen.getByRole('button', { name: 'فتح إعدادات حجم ولون الترجمة' }))

    const group = await screen.findByRole('group', { name: 'لغة الواجهة' })
    fireEvent.click(group.querySelector('button[lang="en"]') as HTMLButtonElement)

    expect(await screen.findByRole('group', { name: 'Interface language' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('ltr')
  })

  it('lists the keyboard shortcuts in the interface language', async () => {
    render(<App />)
    await loadLocalVideo()
    switchToEnglish()
    await screen.findByRole('button', { name: 'Play' })

    fireEvent.keyDown(window, { key: '?' })

    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })
    expect(dialog).toHaveTextContent('Play / pause')
    expect(dialog).toHaveTextContent('Mute / unmute')
  })
})

describe('interface language: persistence and default', () => {
  it('remembers the choice', async () => {
    render(<App />)
    switchToEnglish()
    await screen.findByText('YouTube Dual Subtitles')

    expect(window.localStorage.getItem(STORAGE_KEYS.LANGUAGE)).toBe('"en"')
  })

  it('restores the saved choice when the app starts again', async () => {
    window.localStorage.setItem(STORAGE_KEYS.LANGUAGE, '"en"')
    vi.resetModules()
    const fresh = await import('@/lib/i18n/runtime')

    await fresh.initI18n()

    expect(fresh.getLanguage()).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
  })

  it.each([
    [['en-GB', 'fr'], 'en'],
    [['ar-EG'], 'ar'],
    [['fr-FR', 'de'], 'ar'],
  ])('follows the browser language %j when nothing is saved: %s', async (browserLanguages, expected) => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(browserLanguages)
    vi.resetModules()
    const fresh = await import('@/lib/i18n/runtime')

    expect(fresh.getLanguage()).toBe(expected)
    vi.restoreAllMocks()
  })

  it('lets a saved choice win over the browser language', async () => {
    window.localStorage.setItem(STORAGE_KEYS.LANGUAGE, '"ar"')
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['en-US'])
    vi.resetModules()
    const fresh = await import('@/lib/i18n/runtime')

    expect(fresh.getLanguage()).toBe('ar')
    vi.restoreAllMocks()
  })

  it('ignores a corrupt saved value', async () => {
    window.localStorage.setItem(STORAGE_KEYS.LANGUAGE, '{broken')
    vi.resetModules()
    const fresh = await import('@/lib/i18n/runtime')

    expect(['ar', 'en']).toContain(fresh.getLanguage())
  })
})

describe('interface language is separate from the learning languages', () => {
  it('leaves the saved subtitle and speech settings alone', async () => {
    const tracks = '{"source":"de","translation":"en"}'
    const voices = '{"de":"voice-1"}'
    window.localStorage.setItem(STORAGE_KEYS.TRACK_LANGUAGES, tracks)
    window.localStorage.setItem(STORAGE_KEYS.SPEECH_VOICES, voices)
    render(<App />)

    switchToEnglish()
    await screen.findByText('YouTube Dual Subtitles')

    expect(window.localStorage.getItem(STORAGE_KEYS.TRACK_LANGUAGES)).toBe(tracks)
    expect(window.localStorage.getItem(STORAGE_KEYS.SPEECH_VOICES)).toBe(voices)
  })

  it('keeps the chosen subtitle track language when the interface language changes', async () => {
    window.localStorage.setItem(STORAGE_KEYS.TRACK_LANGUAGES, '{"source":"de","translation":"en"}')
    render(<App />)
    await loadLocalVideo()
    expect(screen.getByLabelText('لغة المسار الأصلي')).toHaveValue('de')

    switchToEnglish()

    expect(await screen.findByLabelText('Source track language')).toHaveValue('de')
  })

  it('names the track languages in the interface language without changing which languages they are', async () => {
    render(<App />)
    await loadLocalVideo()
    expect(screen.getByRole('radio', { name: 'عرض العربية فقط' })).toBeInTheDocument()

    switchToEnglish()

    expect(await screen.findByRole('radio', { name: 'Show Arabic only' })).toBeInTheDocument()
  })
})
