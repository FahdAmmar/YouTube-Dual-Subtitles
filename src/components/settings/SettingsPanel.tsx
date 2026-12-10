import { m, AnimatePresence } from 'framer-motion'
import { X, RotateCcw } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { IconButton } from '@/components/ui/IconButton'
import { Button } from '@/components/ui/Button'
import { Slider } from '@/components/ui/Slider'
import { TrackStyleControl } from './FontSizeControl'
import { StorageUsagePanel } from './StorageUsagePanel'
import { BackupPanel } from './BackupPanel'
import { VoiceSelector } from './VoiceSelector'
import { isSpeechSupported } from '@/lib/utils/textToSpeech'
import { clearLookupCache } from '@/lib/utils/lookupCache'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { STORAGE_KEYS } from '@/constants/theme.constants'
import { useDialogFocusTrap } from '@/hooks/useDialogFocusTrap'
import { useSubtitleSettings } from '@/context/SubtitleSettingsContext'
import { useSavedWords } from '@/context/SavedWordsContext'
import type { SubtitleTrackState } from '@/types/subtitle.types'
import { useI18n } from '@/hooks/useI18n'
import { LanguageSwitcher } from './LanguageSwitcher'

const MIN_SUBTITLE_WIDTH_PERCENT = 40
const MAX_SUBTITLE_WIDTH_PERCENT = 100
const MIN_SUBTITLE_LINE_HEIGHT = 1.1
const MAX_SUBTITLE_LINE_HEIGHT = 2

interface SettingsPanelProps {
  isOpen: boolean
  onClose: () => void
  trackA: SubtitleTrackState
  trackB: SubtitleTrackState
}

/**
 * لوحة إعدادات منزلقة (Drawer) تحوي كل خيارات تخصيص عرض الترجمة
 * منفصلة في مكوّن مستقل ومحمّلة كسولاً (lazy) من App.tsx لتقليل حجم
 * الحزمة الأولية المحمّلة عند فتح التطبيق لأول مرة (تحسين الأداء)
 */
export function SettingsPanel({ isOpen, onClose, trackA, trackB }: SettingsPanelProps) {
  const { t, dir } = useI18n()
  // The panel enters from the inline-end edge, which is the left edge in a right-to-left page
  const hiddenX = dir === 'rtl' ? '-100%' : '100%'
  const {
    settings,
    updateTrackStyle,
    toggleBackdrop,
    setSubtitleWidthPercent,
    setSubtitleLineHeight,
    setAdaptiveAccent,
    resetToDefaults,
  } = useSubtitleSettings()
  const { isHighlightEnabled, setHighlightEnabled } = useSavedWords()
  const [isOnlineLookupOn, setIsOnlineLookupOn] = useLocalStorage<boolean>(STORAGE_KEYS.ONLINE_LOOKUP, true)
  const dialogRef = useDialogFocusTrap(isOpen, onClose)

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/50"
            aria-hidden="true"
          />
          <m.div
            ref={dialogRef}
            initial={{ x: hiddenX }}
            animate={{ x: 0 }}
            exit={{ x: hiddenX }}
            transition={{ type: 'tween', duration: 0.22 }}
            role="dialog"
            aria-modal="true"
            aria-label={t('settings.panel.ariaLabel')}
            tabIndex={-1}
            className="fixed inset-y-0 inset-e-0 z-50 w-full max-w-sm p-3 outline-hidden"
          >
            <Card className="flex h-full flex-col gap-6 overflow-y-auto p-5 shadow-elevated">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-text-primary">{t('settings.panel.title')}</h2>
                <IconButton aria-label={t('settings.panel.close')} onClick={onClose}>
                  <X size={19} aria-hidden="true" />
                </IconButton>
              </div>

              <div className="flex flex-col gap-2 border-s-4 border-border ps-4">
                <h3 className="text-sm font-semibold text-text-primary">{t('language.switcher.label')}</h3>
                <LanguageSwitcher variant="segmented" />
                <p className="text-xs leading-relaxed text-text-muted">{t('language.switcher.hint')}</p>
              </div>

              <TrackStyleControl
                trackTitle={trackA.languageLabel}
                accentClassName="border-track-a"
                style={settings.trackA}
                onChange={(patch) => updateTrackStyle('trackA', patch)}
              />

              <TrackStyleControl
                trackTitle={trackB.languageLabel}
                accentClassName="border-track-b"
                style={settings.trackB}
                onChange={(patch) => updateTrackStyle('trackB', patch)}
              />

              {isSpeechSupported() && (
                <>
                  <VoiceSelector key={trackB.languageCode} languageCode={trackB.languageCode} languageLabel={trackB.languageLabel} />
                  {trackA.languageCode !== trackB.languageCode && (
                    <VoiceSelector key={trackA.languageCode} languageCode={trackA.languageCode} languageLabel={trackA.languageLabel} />
                  )}
                </>
              )}

              <div className="flex flex-col gap-4 border-s-4 border-border ps-4">
                <h3 className="text-sm font-semibold text-text-primary">{t('settings.subtitleBox.title')}</h3>

                <Slider
                  id="subtitle-width"
                  label={t('settings.subtitleBox.width')}
                  valueLabel={`${Math.round(settings.subtitleWidthPercent)}%`}
                  min={MIN_SUBTITLE_WIDTH_PERCENT}
                  max={MAX_SUBTITLE_WIDTH_PERCENT}
                  step={2}
                  value={settings.subtitleWidthPercent}
                  onChange={(event) => setSubtitleWidthPercent(Number(event.target.value))}
                />

                <Slider
                  id="subtitle-line-height"
                  label={t('settings.subtitleBox.lineSpacing')}
                  valueLabel={settings.subtitleLineHeight.toFixed(2)}
                  min={MIN_SUBTITLE_LINE_HEIGHT}
                  max={MAX_SUBTITLE_LINE_HEIGHT}
                  step={0.05}
                  value={settings.subtitleLineHeight}
                  onChange={(event) => setSubtitleLineHeight(Number(event.target.value))}
                />
              </div>

              <label className="flex items-center justify-between text-sm font-medium text-text-secondary">
                {t('settings.backdrop')}
                <input
                  type="checkbox"
                  checked={settings.showBackdrop}
                  onChange={toggleBackdrop}
                  className="h-5 w-5 accent-console"
                />
              </label>

              <div className="flex flex-col gap-1">
                <label className="flex items-center justify-between gap-3 text-sm font-medium text-text-secondary">
                  {t('settings.adaptiveAccent')}
                  <input
                    type="checkbox"
                    checked={settings.adaptiveAccent}
                    onChange={(event) => setAdaptiveAccent(event.target.checked)}
                    className="h-5 w-5 shrink-0 accent-console"
                  />
                </label>
                <p className="text-xs text-text-muted">{t('settings.adaptiveAccent.hint')}</p>
              </div>

              <div className="flex flex-col gap-2">
                <label className="flex items-center justify-between gap-3 text-sm font-medium text-text-secondary">
                  {t('settings.highlightSaved')}
                  <input
                    type="checkbox"
                    checked={isHighlightEnabled}
                    onChange={(event) => setHighlightEnabled(event.target.checked)}
                    className="h-5 w-5 shrink-0 accent-console"
                  />
                </label>
                <p className="text-xs leading-relaxed text-text-muted">
                  {t('settings.highlightSaved.hint')}
                </p>
              </div>

              <div className="flex flex-col gap-2 border-s-4 border-border ps-4">
                <h3 className="text-sm font-semibold text-text-primary">{t('settings.privacy.title')}</h3>
                <label className="flex items-center justify-between gap-3 text-sm font-medium text-text-secondary">
                  {t('settings.privacy.onlineLookup')}
                  <input
                    type="checkbox"
                    checked={isOnlineLookupOn}
                    onChange={(event) => setIsOnlineLookupOn(event.target.checked)}
                    className="h-5 w-5 shrink-0 accent-console"
                  />
                </label>
                <p className="text-xs leading-relaxed text-text-muted">
                  {t('settings.privacy.onlineLookup.hint')}
                </p>
                <Button variant="secondary" size="sm" onClick={clearLookupCache} className="w-fit">
                  {t('settings.privacy.clearCache')}
                </Button>
              </div>

              <Button variant="secondary" size="sm" onClick={resetToDefaults} className="mt-auto">
                <RotateCcw size={15} aria-hidden="true" />
                {t('settings.resetDefaults')}
              </Button>

              <StorageUsagePanel isOpen={isOpen} />
              <BackupPanel />
            </Card>
          </m.div>
        </>
      )}
    </AnimatePresence>
  )
}
