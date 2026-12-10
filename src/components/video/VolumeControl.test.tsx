import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VolumeControl } from './VolumeControl'
import { setLanguage } from '@/lib/i18n/runtime'

const originalMatchMedia = window.matchMedia

/** From 640px up the slider sits in the bar; below it, it hides in a popover */
function setViewport(isWide: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: isWide && query === '(min-width: 640px)',
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

function renderControl(props: Partial<Parameters<typeof VolumeControl>[0]> = {}) {
  const onToggleMute = vi.fn()
  const onSetVolume = vi.fn()
  render(
    <VolumeControl
      volume={70}
      isMuted={false}
      canSetVolume
      onToggleMute={onToggleMute}
      onSetVolume={onSetVolume}
      {...props}
    />,
  )
  return { onToggleMute, onSetVolume }
}

describe('VolumeControl on a wide screen', () => {
  it('shows a mute button and a slider that reads the current level', () => {
    setViewport(true)
    renderControl()
    const slider = screen.getByRole('slider', { name: 'مستوى الصوت' })
    expect(slider).toHaveValue('70')
    expect(slider).toHaveAttribute('aria-valuetext', '70%')
    expect(screen.getByRole('button', { name: 'كتم الصوت' })).toBeInTheDocument()
  })

  it('reports the level the slider is moved to', () => {
    setViewport(true)
    const { onSetVolume } = renderControl()
    fireEvent.change(screen.getByRole('slider', { name: 'مستوى الصوت' }), { target: { value: '30' } })
    expect(onSetVolume).toHaveBeenCalledWith(30)
  })

  it('mutes through the button', async () => {
    setViewport(true)
    const { onToggleMute } = renderControl()
    await userEvent.click(screen.getByRole('button', { name: 'كتم الصوت' }))
    expect(onToggleMute).toHaveBeenCalledOnce()
  })

  it('shows clearly that the sound is muted: the button offers to unmute, the slider rests at 0 and says "muted"', () => {
    setViewport(true)
    renderControl({ isMuted: true })
    expect(screen.getByRole('button', { name: 'تفعيل الصوت' })).toBeInTheDocument()
    const slider = screen.getByRole('slider', { name: 'مستوى الصوت' })
    expect(slider).toHaveValue('0')
    expect(slider).toHaveAttribute('aria-valuetext', 'صامت')
    expect(screen.getByText('صامت')).toBeInTheDocument()
  })

  it('fills the slider from the start edge of the page in both directions', () => {
    setViewport(true)
    renderControl()
    expect(screen.getByRole('slider', { name: 'مستوى الصوت' }).style.getPropertyValue('--fill-direction')).toBe('to left')

    setLanguage('en', { persist: false })
    renderControl()
    const sliders = screen.getAllByRole('slider', { name: 'Volume' })
    expect(sliders[sliders.length - 1]?.style.getPropertyValue('--fill-direction')).toBe('to right')
  })

  it('is labelled in the interface language', () => {
    setLanguage('en', { persist: false })
    setViewport(true)
    renderControl()
    expect(screen.getByRole('button', { name: 'Mute' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Volume' })).toHaveAttribute('aria-valuetext', '70%')
  })
})

describe('VolumeControl on a device that cannot set the volume', () => {
  it('offers only the mute button, with the reason in its description, and no slider that would do nothing', () => {
    setViewport(true)
    renderControl({ canSetVolume: false })
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'كتم الصوت' })).toHaveAccessibleDescription('مستوى الصوت يُضبط من أزرار جهازك.')
  })

  it('also does so on a narrow screen, without a popover', () => {
    setViewport(false)
    renderControl({ canSetVolume: false })
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'التحكم في مستوى الصوت' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'كتم الصوت' })).toBeInTheDocument()
  })
})

describe('VolumeControl on a narrow screen', () => {
  it('keeps the bar uncluttered: only a button until it is opened', () => {
    setViewport(false)
    renderControl()
    const trigger = screen.getByRole('button', { name: 'التحكم في مستوى الصوت' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  })

  it('opens a popover with the mute button and the slider', async () => {
    setViewport(false)
    const { onSetVolume, onToggleMute } = renderControl()
    const trigger = screen.getByRole('button', { name: 'التحكم في مستوى الصوت' })
    await userEvent.click(trigger)

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    fireEvent.change(screen.getByRole('slider', { name: 'مستوى الصوت' }), { target: { value: '55' } })
    expect(onSetVolume).toHaveBeenCalledWith(55)

    await userEvent.click(screen.getByRole('button', { name: 'كتم الصوت' }))
    expect(onToggleMute).toHaveBeenCalledOnce()
  })

  it('closes with Escape and hands the focus back to the button', async () => {
    setViewport(false)
    renderControl()
    const trigger = screen.getByRole('button', { name: 'التحكم في مستوى الصوت' })
    await userEvent.click(trigger)
    screen.getByRole('slider', { name: 'مستوى الصوت' }).focus()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes when the user presses anywhere outside of it', async () => {
    setViewport(false)
    renderControl()
    await userEvent.click(screen.getByRole('button', { name: 'التحكم في مستوى الصوت' }))
    expect(screen.getByRole('slider', { name: 'مستوى الصوت' })).toBeInTheDocument()

    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  })

  it('shows the muted state on the closed button as well, through its icon, and in the popover as text', async () => {
    setViewport(false)
    renderControl({ isMuted: true })
    await userEvent.click(screen.getByRole('button', { name: 'التحكم في مستوى الصوت' }))
    expect(screen.getByText('صامت')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'تفعيل الصوت' })).toBeInTheDocument()
  })
})
