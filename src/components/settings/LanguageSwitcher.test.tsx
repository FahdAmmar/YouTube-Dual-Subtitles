import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react'
import { LanguageSwitcher } from './LanguageSwitcher'
import { useI18n } from '@/hooks/useI18n'
import { getLanguage } from '@/lib/i18n/runtime'

describe('LanguageSwitcher (toggle)', () => {
  it('offers the other language, named in its own script and marked with its own language', () => {
    render(<LanguageSwitcher />)
    const button = screen.getByRole('button', { name: 'English' })
    expect(button).toHaveAttribute('lang', 'en')
  })

  it('switches the interface and then offers the way back', async () => {
    render(<LanguageSwitcher />)
    fireEvent.click(screen.getByRole('button', { name: 'English' }))

    expect(getLanguage()).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    const back = await screen.findByRole('button', { name: 'العربية' })
    expect(back).toHaveAttribute('lang', 'ar')

    fireEvent.click(back)
    expect(getLanguage()).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
  })
})

describe('LanguageSwitcher (segmented)', () => {
  it('shows both languages and marks the one in use', () => {
    render(<LanguageSwitcher variant="segmented" />)
    expect(screen.getByRole('group', { name: 'لغة الواجهة' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('switches when the other language is chosen, and its own label follows the new language', async () => {
    render(<LanguageSwitcher variant="segmented" />)
    fireEvent.click(screen.getByRole('button', { name: 'English' }))

    expect(await screen.findByRole('group', { name: 'Interface language' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('useI18n', () => {
  it('translates in the current language and re-renders its users when the language changes', async () => {
    const { result } = renderHook(() => useI18n())
    expect(result.current.language).toBe('ar')
    expect(result.current.dir).toBe('rtl')
    expect(result.current.t('common.close')).toBe('إغلاق')

    await act(async () => {
      await result.current.setLanguage('en')
    })

    expect(result.current.language).toBe('en')
    expect(result.current.dir).toBe('ltr')
    expect(result.current.t('common.close')).toBe('Close')
  })

  it('fills placeholders and picks plural forms', () => {
    const { result } = renderHook(() => useI18n())
    expect(result.current.t('video.history.remove', { name: 'clip' })).toBe('إزالة clip من السجل')
    expect(result.current.tp('reading.tools.results', 1)).toBe('1 نتيجة')
    expect(result.current.tp('reading.tools.results', 5)).toBe('5 نتائج')
  })

  it('hands out a new translate function after a change, so memoised callers refresh', async () => {
    const { result } = renderHook(() => useI18n())
    const before = result.current.t
    await act(async () => {
      await result.current.setLanguage('en')
    })
    expect(result.current.t).not.toBe(before)
  })
})
