import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { GlossaryPanel } from '@/components/console/GlossaryPanel'
import { VideoKeyProvider } from '@/context/VideoKeyContext'
import { GLOSSARY_PAGE_SIZE } from '@/lib/utils/glossaryFilter'
import { makeGlossaryEntryId, saveGlossaryEntry } from '@/lib/utils/glossaryStore'

const TOTAL = GLOSSARY_PAGE_SIZE * 2 + 50

beforeEach(() => {
  window.localStorage.clear()
  for (let index = 0; index < TOTAL; index += 1) {
    saveGlossaryEntry({
      id: makeGlossaryEntryId(`wort${index}`, 'de'),
      word: `wort${index}`,
      languageCode: 'de',
      partOfSpeech: '',
      definition: '',
      example: null,
      addedAt: 1_000 + index,
    })
  }
})

function renderPanel() {
  return render(
    <VideoKeyProvider value={null}>
      <GlossaryPanel isOpen onClose={() => {}} />
    </VideoKeyProvider>,
  )
}

const drawnWords = () => screen.queryAllByTestId('entry-word').map((node) => node.textContent)

describe('a long vocabulary list', () => {
  it('draws one page of cards at first, and says how many more there are', () => {
    renderPanel()

    expect(drawnWords()).toHaveLength(GLOSSARY_PAGE_SIZE)
    expect(screen.getByRole('button', { name: `عرض المزيد (${TOTAL - GLOSSARY_PAGE_SIZE})` })).toBeInTheDocument()
  })

  it('reveals the rest a page at a time, and removes the button once everything is shown', () => {
    renderPanel()

    fireEvent.click(screen.getByRole('button', { name: `عرض المزيد (${TOTAL - GLOSSARY_PAGE_SIZE})` }))
    expect(drawnWords()).toHaveLength(GLOSSARY_PAGE_SIZE * 2)

    fireEvent.click(screen.getByRole('button', { name: 'عرض المزيد (50)' }))
    expect(drawnWords()).toHaveLength(TOTAL)
    expect(screen.queryByRole('button', { name: /عرض المزيد/ })).not.toBeInTheDocument()
  })

  it('still finds a word that is beyond the first page', () => {
    renderPanel()
    expect(drawnWords()).not.toContain('wort0')

    fireEvent.change(screen.getByRole('searchbox', { name: 'بحث في المفردات' }), { target: { value: 'wort0' } })

    expect(drawnWords()).toEqual(['wort0'])
    expect(screen.queryByRole('button', { name: /عرض المزيد/ })).not.toBeInTheDocument()
  })
})
