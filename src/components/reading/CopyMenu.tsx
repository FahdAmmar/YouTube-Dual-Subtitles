import { useEffect, useRef, useState } from 'react'
import { Copy } from 'lucide-react'
import { IconButton } from '@/components/ui/IconButton'
import type { CopyScope } from '@/lib/subtitles/formatTranscript'
import { useI18n } from '@/hooks/useI18n'
import type { MessageKey } from '@/lib/i18n/runtime'

interface CopyMenuProps {
  onCopy: (scope: CopyScope) => void
}

const OPTIONS: { scope: CopyScope; labelKey: MessageKey }[] = [
  { scope: 'both', labelKey: 'reading.copy.both' },
  { scope: 'source', labelKey: 'reading.copy.source' },
  { scope: 'translation', labelKey: 'reading.copy.translation' },
]

export function CopyMenu({ onCopy }: CopyMenuProps) {
  const { t } = useI18n()
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <div ref={containerRef} className="relative">
      <IconButton
        aria-label={t('reading.copy.label')}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((previous) => !previous)}
        className="h-9 w-9"
      >
        <Copy size={16} aria-hidden="true" />
      </IconButton>

      {isOpen && (
        <div
          role="menu"
          className="absolute inset-e-0 top-full z-10 mt-1 w-56 rounded-md border border-border bg-surface-elevated p-1 shadow-elevated"
        >
          {OPTIONS.map(({ scope, labelKey }) => (
            <button
              key={scope}
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false)
                onCopy(scope)
              }}
              className="block w-full rounded-sm px-3 py-2 text-start text-sm text-text-primary transition-colors hover:bg-border/40 focus-visible:bg-border/40 focus-visible:outline-hidden"
            >
              {t(labelKey)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
