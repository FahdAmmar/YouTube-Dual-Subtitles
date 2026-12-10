import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest'
import { useState, type ReactElement } from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { resetIndexedDb } from '@/__tests__/testHelpers/resetIndexedDb'
import { ErrorBoundary } from '@/components/system/ErrorBoundary'
import { FeatureErrorNotice } from '@/components/system/FeatureErrorNotice'
import { STORAGE_KEYS } from '@/constants/theme.constants'
import { setLanguage } from '@/lib/i18n/runtime'
import { BACKUP_FORMAT } from '@/lib/utils/backup'

const downloadTextFile = vi.fn()
vi.mock('@/lib/subtitles/serializeSRT', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/subtitles/serializeSRT')>()),
  downloadTextFile: (...args: unknown[]) => downloadTextFile(...args),
}))

let errorSpy: MockInstance<typeof console.error>

beforeEach(() => {
  window.localStorage.clear()
  resetIndexedDb()
  downloadTextFile.mockClear()
  // React and jsdom both log the error a boundary catches on purpose
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  errorSpy.mockRestore()
})

function Boom(): ReactElement {
  throw new Error('boom')
}

function renderCrashedApp() {
  return render(
    <ErrorBoundary>
      <Boom />
    </ErrorBoundary>,
  )
}

describe('the error screen of the whole app', () => {
  it('explains what happened and offers a reload, a copy of the data, and a reset', () => {
    renderCrashedApp()

    expect(screen.getByRole('heading', { name: 'حدث خطأ غير متوقع' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'إعادة تحميل الصفحة' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'تنزيل نسخة من بياناتي' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'إعادة ضبط بيانات التطبيق' })).toBeInTheDocument()
  })

  it('is written in English when the interface is English', () => {
    setLanguage('en', { persist: false })
    renderCrashedApp()

    expect(screen.getByRole('heading', { name: 'An unexpected error occurred' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download a copy of my data' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset app data' })).toBeInTheDocument()
  })

  it('downloads a backup of what was saved, so the data can be kept before anything is reset', async () => {
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, '{"a":1}')
    renderCrashedApp()

    await userEvent.click(screen.getByRole('button', { name: 'تنزيل نسخة من بياناتي' }))

    await waitFor(() => expect(downloadTextFile).toHaveBeenCalledTimes(1))
    const [content, fileName] = downloadTextFile.mock.calls[0] as [string, string]
    expect(JSON.parse(content)).toMatchObject({ format: BACKUP_FORMAT, local: { [STORAGE_KEYS.GLOSSARY]: '{"a":1}' } })
    expect(fileName).toMatch(/^dual-subtitles-backup_\d{4}-\d{2}-\d{2}\.json$/)
    expect(await screen.findByRole('status')).toHaveTextContent('تم تنزيل النسخة الاحتياطية')
  })

  it('asks before deleting anything, and leaves the data alone when the learner backs out', async () => {
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, '{"a":1}')
    renderCrashedApp()

    await userEvent.click(screen.getByRole('button', { name: 'إعادة ضبط بيانات التطبيق' }))

    expect(screen.getByText(/سيُحذف كل ما حُفظ في هذا المتصفح/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'إلغاء' })).toHaveFocus()
    expect(window.localStorage.getItem(STORAGE_KEYS.GLOSSARY)).toBe('{"a":1}')

    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }))

    expect(screen.queryByText(/سيُحذف كل ما حُفظ في هذا المتصفح/)).not.toBeInTheDocument()
    expect(window.localStorage.getItem(STORAGE_KEYS.GLOSSARY)).toBe('{"a":1}')
  })

  it('deletes everything that was saved once the learner confirms', async () => {
    window.localStorage.setItem(STORAGE_KEYS.GLOSSARY, '{"a":1}')
    window.localStorage.setItem(STORAGE_KEYS.THEME, '"light"')
    window.localStorage.setItem('another-app:setting', 'keep me')
    renderCrashedApp()

    await userEvent.click(screen.getByRole('button', { name: 'إعادة ضبط بيانات التطبيق' }))
    await userEvent.click(screen.getByRole('button', { name: 'نعم، احذف كل شيء' }))

    await waitFor(() => expect(window.localStorage.getItem(STORAGE_KEYS.GLOSSARY)).toBeNull())
    expect(window.localStorage.getItem(STORAGE_KEYS.THEME)).toBeNull()
    expect(window.localStorage.getItem('another-app:setting')).toBe('keep me')
  })
})

describe('an error boundary around one feature', () => {
  it('shows its own fallback and leaves the rest of the screen working', () => {
    render(
      <>
        <ErrorBoundary fallback={() => <p>panel failed</p>}>
          <Boom />
        </ErrorBoundary>
        <p>the player</p>
      </>,
    )

    expect(screen.getByText('panel failed')).toBeInTheDocument()
    expect(screen.getByText('the player')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'حدث خطأ غير متوقع' })).not.toBeInTheDocument()
  })

  it('tries its children again when the fallback asks to', () => {
    let shouldFail = true
    function Flaky(): ReactElement {
      if (shouldFail) throw new Error('flaky')
      return <p>working again</p>
    }
    render(
      <ErrorBoundary fallback={(reset) => <button onClick={reset}>retry</button>}>
        <Flaky />
      </ErrorBoundary>,
    )

    shouldFail = false
    fireEvent.click(screen.getByRole('button', { name: 'retry' }))

    expect(screen.getByText('working again')).toBeInTheDocument()
  })

  it('tries again by itself only when a reset key changes, such as a panel opened again', () => {
    let isBroken = true
    function MaybeBroken(): ReactElement {
      if (isBroken) throw new Error('broken')
      return <p>panel content</p>
    }
    function Harness() {
      const [isOpen, setIsOpen] = useState(true)
      return (
        <>
          <button onClick={() => setIsOpen((open) => !open)}>toggle</button>
          <ErrorBoundary resetKeys={[isOpen]} fallback={() => <p>panel failed</p>}>
            <MaybeBroken />
          </ErrorBoundary>
        </>
      )
    }
    render(<Harness />)
    expect(screen.getByText('panel failed')).toBeInTheDocument()

    // Fixed in the meantime, but nothing changed for the boundary yet: it does not retry on its own
    isBroken = false
    expect(screen.getByText('panel failed')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'toggle' }))

    expect(screen.getByText('panel content')).toBeInTheDocument()
  })
})

describe('the notice a failed panel shows', () => {
  it('says the rest of the app still works, and can close the panel or reload', () => {
    const onClose = vi.fn()
    render(<FeatureErrorNotice onClose={onClose} />)

    expect(screen.getByRole('alert')).toHaveTextContent('بقية التطبيق تعمل')
    expect(screen.getByRole('button', { name: 'إعادة تحميل الصفحة' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'إغلاق' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('is written in English when the interface is English', () => {
    setLanguage('en', { persist: false })
    render(<FeatureErrorNotice onClose={() => {}} />)

    expect(screen.getByRole('alert')).toHaveTextContent('The rest of the app still works')
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })
})
