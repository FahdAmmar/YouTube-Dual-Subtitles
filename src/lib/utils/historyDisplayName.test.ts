import { describe, it, expect } from 'vitest'
import { resolveHistoryDisplayName } from './historyDisplayName'
import { loadCatalog, translateIn } from '@/lib/i18n/runtime'

await Promise.all([loadCatalog('ar'), loadCatalog('en')])

const arabic = (key: Parameters<typeof translateIn>[1]) => translateIn('ar', key)
const english = (key: Parameters<typeof translateIn>[1]) => translateIn('en', key)

const youtube = { type: 'youtube', videoId: 'abc' } as const
const vimeo = { type: 'vimeo', videoId: '1', hash: null } as const
const local = { type: 'local', fileName: 'lesson.mp4' } as const

describe('resolveHistoryDisplayName', () => {
  it('shows the saved title when there is one', () => {
    expect(resolveHistoryDisplayName({ displayName: 'My lesson', source: youtube }, english)).toBe('My lesson')
  })

  it('shows a placeholder in the interface language when no title could be read', () => {
    expect(resolveHistoryDisplayName({ displayName: '', source: youtube }, arabic)).toBe('فيديو يوتيوب')
    expect(resolveHistoryDisplayName({ displayName: '', source: youtube }, english)).toBe('YouTube video')
    expect(resolveHistoryDisplayName({ displayName: '  ', source: vimeo }, english)).toBe('Vimeo video')
  })

  it('treats the Arabic placeholder older versions saved as a missing title, so it follows the language too', () => {
    expect(resolveHistoryDisplayName({ displayName: 'فيديو يوتيوب', source: youtube }, english)).toBe('YouTube video')
    expect(resolveHistoryDisplayName({ displayName: 'فيديو Vimeo', source: vimeo }, english)).toBe('Vimeo video')
  })

  it('uses the file name for a local video', () => {
    expect(resolveHistoryDisplayName({ displayName: '', source: local }, english)).toBe('lesson.mp4')
    expect(resolveHistoryDisplayName({ displayName: 'lesson.mp4', source: local }, english)).toBe('lesson.mp4')
  })
})
