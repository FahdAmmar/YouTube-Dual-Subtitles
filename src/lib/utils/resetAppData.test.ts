import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { resetIndexedDb } from '@/__tests__/testHelpers/resetIndexedDb'
import { STORAGE_KEYS } from '@/constants/theme.constants'
import { GLOSSARY_CORRUPT_KEY } from './glossaryStore'
import { saveSubtitleContent, getSubtitleContent } from './subtitleContentStore'
import { resetAppData } from './resetAppData'

beforeEach(() => {
  window.localStorage.clear()
  resetIndexedDb()
})

describe('resetAppData', () => {
  it('removes every key the app registered', async () => {
    for (const key of Object.values(STORAGE_KEYS)) window.localStorage.setItem(key, 'saved')

    expect(await resetAppData()).toBe(true)

    for (const key of Object.values(STORAGE_KEYS)) expect(window.localStorage.getItem(key), key).toBeNull()
  })

  it('also removes the parked vocabulary copy and the lookup cache', async () => {
    window.localStorage.setItem(GLOSSARY_CORRUPT_KEY, '{"broken":')
    window.localStorage.setItem('ydc:lookup-cache', '{}')

    await resetAppData()

    expect(window.localStorage.getItem(GLOSSARY_CORRUPT_KEY)).toBeNull()
    expect(window.localStorage.getItem('ydc:lookup-cache')).toBeNull()
  })

  it('leaves data that belongs to something else on the same origin alone', async () => {
    window.localStorage.setItem('another-app:setting', 'keep me')

    await resetAppData()

    expect(window.localStorage.getItem('another-app:setting')).toBe('keep me')
  })

  it('empties the stored subtitle files', async () => {
    await saveSubtitleContent('youtube:abc', 'source', 'ar.srt', 'CONTENT')
    expect(await getSubtitleContent('youtube:abc', 'source', 'ar.srt')).toBe('CONTENT')

    expect(await resetAppData()).toBe(true)

    expect(await getSubtitleContent('youtube:abc', 'source', 'ar.srt')).toBeNull()
  })
})
