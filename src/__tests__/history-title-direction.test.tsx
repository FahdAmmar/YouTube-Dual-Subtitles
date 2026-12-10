import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { WatchHistoryList } from '@/components/video/WatchHistoryList'
import { STORAGE_KEYS } from '@/constants/theme.constants'
import type { WatchHistoryEntry } from '@/types/history.types'

beforeEach(() => {
  window.localStorage.clear()
})

function seed(displayName: string) {
  const entry: WatchHistoryEntry = {
    videoKey: 'youtube:abc',
    source: { type: 'youtube', videoId: 'abc' },
    displayName,
    lastWatchedAt: Date.now(),
    subtitleFileNames: {},
  }
  window.localStorage.setItem(STORAGE_KEYS.WATCH_HISTORY, JSON.stringify({ [entry.videoKey]: entry }))
}

describe('history titles in a right-to-left page', () => {
  it('follow the direction of the title itself, so a Latin title is cut at its end and not at its start', () => {
    seed('Deutsch lernen mit Geschichten | A1-A2')
    render(<WatchHistoryList onSelectYoutube={() => {}} onSelectVimeo={() => {}} onSelectLocal={() => {}} />)

    expect(screen.getByText('Deutsch lernen mit Geschichten | A1-A2')).toHaveAttribute('dir', 'auto')
  })

  it('do the same for an Arabic title', () => {
    seed('تعلم الألمانية بالقصص')
    render(<WatchHistoryList onSelectYoutube={() => {}} onSelectVimeo={() => {}} onSelectLocal={() => {}} />)

    expect(screen.getByText('تعلم الألمانية بالقصص')).toHaveAttribute('dir', 'auto')
  })
})
