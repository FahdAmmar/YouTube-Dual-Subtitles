import { useRef, type ChangeEvent } from 'react'
import { Upload, CheckCircle2, Loader2, XCircle, History } from 'lucide-react'
import { SyncOffsetControl } from '@/components/subtitles/SyncOffsetControl'
import { TwoPointSync } from '@/components/subtitles/TwoPointSync'
import { LanguageSelect } from './LanguageSelect'
import { cn } from '@/lib/utils/cn'
import { toSyncedFileName } from '@/lib/subtitles/twoPointSync'
import { SUBTITLE_FILE_ACCEPT } from '@/lib/subtitles/parseSubtitleFile'
import type { SubtitleTrackState, TrackLanguageControls, TrackOffsetControls } from '@/types/subtitle.types'
import { useI18n } from '@/hooks/useI18n'

interface SourceFileRowProps {
  track: SubtitleTrackState
  accentClassName: string
  onFileSelected: (file: File) => void
  offsetControls: TrackOffsetControls
  /** اختيار اللغة صراحةً من القائمة — كشف تلقائي (null) ما لم يختر المستخدم لغةً */
  languageControls: TrackLanguageControls
  /** يصف للمستخدم قارئات الشاشة أيّ مسار يتغيّر به — المساران يعرضان نفس نص "تلقائي" */
  languageAriaLabel: string
  /** اسم ملف كان مستخدَماً لهذا المسار في هذا الفيديو تحديداً آخر مرة — يُعرَض كتذكير فقط طالما لا يوجد ملف محمَّل حالياً */
  rememberedFileName?: string
  /** Together these enable the two-point sync for drifting subtitles */
  getCurrentTime?: () => number
  onSeek?: (seconds: number) => void
  onRetime?: (scale: number, offset: number) => void
}

/**
 * صف مضغوط يلخّص حالة مسار ترجمة واحد داخل لوحة التحكم — بديل مصغّر عن
 * بطاقة الرفع الكبيرة (SubtitleTrackCard) المناسب لمساحة الشريط الجانبي
 * الضيقة نسبياً بعد بدء التشغيل. يسمح بتغيير الملف في أي وقت دون الحاجة
 * للعودة لشاشة الإعداد الأولية.
 */
export function SourceFileRow({
  track,
  accentClassName,
  onFileSelected,
  offsetControls,
  languageControls,
  languageAriaLabel,
  rememberedFileName,
  getCurrentTime,
  onSeek,
  onRetime,
}: SourceFileRowProps) {
  const { t } = useI18n()
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file) onFileSelected(file)
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-border bg-surface-elevated/50 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', accentClassName)} aria-hidden="true" />
          <LanguageSelect
            explicitCode={languageControls.explicitCode}
            onSelect={languageControls.onSelect}
            ariaLabel={languageAriaLabel}
            title={t('console.trackLanguage.title', {
              language: track.languageLabel,
              mode: ` — ${t(languageControls.explicitCode ? 'console.trackLanguage.explicit' : 'console.trackLanguage.auto')}`,
            })}
          />
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-1 font-mono text-xs text-text-muted transition-colors hover:text-console focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
        >
          <Upload size={11} aria-hidden="true" />
          {track.fileName ? 'CHANGE' : 'UPLOAD'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={SUBTITLE_FILE_ACCEPT}
          className="sr-only"
          aria-label={t('console.upload.trackFile', { language: track.languageLabel })}
          onChange={handleChange}
        />
      </div>

      <div className="flex items-center gap-2">
        {track.status === 'ready' && track.fileName && (
          <p className="flex min-w-0 flex-1 items-center gap-1 truncate text-xs text-success">
            <CheckCircle2 size={11} className="shrink-0" aria-hidden="true" />
            <span dir="auto" className="truncate">{track.fileName}</span>
          </p>
        )}
        {track.status === 'parsing' && (
          <p className="flex flex-1 items-center gap-1 text-xs text-text-muted">
            <Loader2 size={11} className="animate-spin" aria-hidden="true" />
            {t('console.parsing')}
          </p>
        )}
        {track.status === 'error' && track.errorMessage && (
          <p role="alert" className="flex min-w-0 flex-1 items-center gap-1 truncate text-xs text-error">
            <XCircle size={11} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{track.errorKey ? t(track.errorKey) : track.errorMessage}</span>
          </p>
        )}
        {track.status === 'empty' && rememberedFileName && (
          <p className="flex min-w-0 flex-1 items-center gap-1 truncate text-xs text-console">
            <History size={11} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{t('console.upload.reupload', { name: rememberedFileName })}</span>
          </p>
        )}
        {track.status === 'empty' && !rememberedFileName && (
          <p className="flex-1 text-xs text-text-muted">{t('console.upload.none')}</p>
        )}

        {track.cues.length > 0 && (
          <div className="shrink-0">
            <SyncOffsetControl
              offsetSeconds={track.syncOffsetSeconds}
              onNudge={offsetControls.nudgeSyncOffset}
              onReset={offsetControls.resetSyncOffset}
            />
          </div>
        )}
      </div>

      {getCurrentTime && onSeek && onRetime && track.cues.length >= 2 && (
        // The key restarts the form for a different file, but not for the same file after it was
        // synced (its name changes to *.synced.srt), or the confirmation message would vanish
        <TwoPointSync
          key={toSyncedFileName(track.fileName ?? '')}
          cues={track.cues}
          getCurrentTime={getCurrentTime}
          onSeek={onSeek}
          onApply={onRetime}
        />
      )}
    </div>
  )
}
