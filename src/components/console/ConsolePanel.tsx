import { useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type RefObject } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { SlidersHorizontal, ChevronDown, ChevronUp, ArrowLeftRight, Languages, CheckCircle2, Loader2, XCircle, Upload, Keyboard, Search, X, BookMarked, BookOpenText, Star } from 'lucide-react'
import { ViewModeToggle } from './ViewModeToggle'
import { SourceFileRow } from './SourceFileRow'
import { DownloadSubtitles } from './DownloadSubtitles'
import { TranscriptList } from './TranscriptList'
import { IconButton } from '@/components/ui/IconButton'
import { OverflowMenu } from '@/components/ui/OverflowMenu'
import { cn } from '@/lib/utils/cn'
import { filterBookmarkedSlices, filterSlicesByQuery } from '@/lib/subtitles/filterSlices'
import { SUBTITLE_FILE_ACCEPT } from '@/lib/subtitles/parseSubtitleFile'
import type { SubtitleTrackState, TrackLanguageControls, TrackOffsetControls } from '@/types/subtitle.types'
import type { PairedSlice } from '@/lib/subtitles/pairCues'
import type { ViewMode } from '@/types/theme.types'
import type { SidebarPosition } from '@/hooks/useSidebarPosition'
import { useI18n } from '@/hooks/useI18n'
import type { MessageKey } from '@/lib/i18n/runtime'

/** حالة رفع الملف الثنائي اللغة — معزولة عن حالة كل مسار لأن ملفاً واحداً يُغذّي الاثنين معاً */
type BilingualUploadStatus = 'idle' | 'parsing' | 'ready' | 'error'

interface BilingualUploadState {
  status: BilingualUploadStatus
  fileName: string | null
  errorMessage: string | null
  errorKey?: MessageKey | null
}

interface ConsolePanelProps {
  sourceTrack: SubtitleTrackState
  translationTrack: SubtitleTrackState
  sourceControls: TrackOffsetControls
  translationControls: TrackOffsetControls
  /** اختيار لغة كل مسار صراحةً من القائمة (المساريْن معاً) */
  sourceLanguageControls: TrackLanguageControls
  translationLanguageControls: TrackLanguageControls
  onUploadSource: (file: File) => void
  onUploadTranslation: (file: File) => void
  bilingualUpload: BilingualUploadState
  onUploadBilingual: (file: File) => void
  slices: PairedSlice[]
  viewMode: ViewMode
  revealedIndex: number | null
  bookmarkedIds: ReadonlySet<string>
  onToggleBookmark: (slice: PairedSlice) => void
  onViewModeChange: (mode: ViewMode) => void
  getCurrentTime: () => number
  onSeek: (seconds: number) => void
  onOpenSettings: () => void
  onOpenShortcutsHelp: () => void
  onOpenGlossary: () => void
  onOpenReading: () => void
  onRetimeSource?: (scale: number, offset: number) => void
  onRetimeTranslation?: (scale: number, offset: number) => void
  sidebarPosition: SidebarPosition
  onToggleSidebarPosition: () => void
  rememberedSourceFileName?: string
  rememberedTranslationFileName?: string
  /** يُمرَّر من AppShell كي يستطيع اختصار "/" في VideoStage (مكوّن شقيق) التركيز على هذا الحقل */
  searchInputRef?: RefObject<HTMLInputElement>
}

/**
 * لوحة التحكم الجانبية — "الكونسول" — تجمع كل ما يخص إدارة الترجمة في
 * مكان واحد منفصل عن منطقة الفيديو: وضع العرض، حالة الملفات المرفوعة،
 * التنزيل، ثم قائمة النص المتزامن القابلة للتمرير (تأخذ المساحة المتبقية)
 */
export function ConsolePanel({
  sourceTrack,
  translationTrack,
  sourceControls,
  translationControls,
  sourceLanguageControls,
  translationLanguageControls,
  onUploadSource,
  onUploadTranslation,
  bilingualUpload,
  onUploadBilingual,
  slices,
  viewMode,
  revealedIndex,
  bookmarkedIds,
  onToggleBookmark,
  onViewModeChange,
  getCurrentTime,
  onSeek,
  onOpenSettings,
  onOpenShortcutsHelp,
  onOpenGlossary,
  onOpenReading,
  onRetimeSource,
  onRetimeTranslation,
  sidebarPosition,
  onToggleSidebarPosition,
  rememberedSourceFileName,
  rememberedTranslationFileName,
  searchInputRef,
}: ConsolePanelProps) {
  const { t } = useI18n()
  // طي قسم الرفع/العرض/التنزيل تلقائياً بمجرد جهوزية المسارين معاً، لصالح
  // تفريغ أكبر مساحة ممكنة لقائمة النص المتزامن — وهو الغرض الأساسي من
  // اللوحة الجانبية بعد اكتمال الإعداد. يبقى القسم قابلاً للطي/الإظهار
  // يدوياً في أي وقت لاحق عبر السهم، لأن المستخدم قد يحتاج لاحقاً تغيير
  // ملف، ضبط إزاحة تزامن، أو تنزيل الترجمة
  const [isUploadSectionExpanded, setIsUploadSectionExpanded] = useState(true)
  const hasAutoCollapsedRef = useRef(false)
  const bothTracksReady = sourceTrack.status === 'ready' && translationTrack.status === 'ready'

  const [searchQuery, setSearchQuery] = useState('')
  const trimmedSearchQuery = searchQuery.trim()
  const isSearchActive = trimmedSearchQuery.length > 0
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false)
  const isFilterActive = isSearchActive || showBookmarksOnly
  const filteredSlices = useMemo(() => {
    const scoped = showBookmarksOnly ? filterBookmarkedSlices(slices, bookmarkedIds) : slices
    return filterSlicesByQuery(scoped, trimmedSearchQuery)
  }, [slices, bookmarkedIds, showBookmarksOnly, trimmedSearchQuery])

  // Escape: يمسح نص البحث أولاً إن وُجد، وإلا يُفرغ التركيز عن الحقل —
  // تماماً كسلوك حقول البحث المألوف في تطبيقات أخرى (مثال: GitHub)
  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    if (searchQuery) {
      setSearchQuery('')
    } else {
      event.currentTarget.blur()
    }
  }

  // مهلة قصيرة قبل الطي التلقائي: عند الرفع الثنائي اللغة (ملف واحد يملأ
  // المسارين معاً في نفس اللحظة)، كان الطي يحدث فوراً قبل أن يرى المستخدم
  // تأكيد "✓ اسم الملف" إطلاقاً — يختفي الصف بأكمله في نفس اللحظة التي
  // يظهر فيها. هذا التأخير يمنح تغذية راجعة الرفع فرصة حقيقية للظهور أولاً،
  // ثم يُطوى القسم بسلاسة (عبر حركة AnimatePresence الموجودة أصلاً) بعدها
  const AUTO_COLLAPSE_DELAY_MS = 900

  useEffect(() => {
    // الشرط hasAutoCollapsedRef يضمن أن هذا يحدث تلقائياً *مرة واحدة فقط*
    // (أول انتقال إلى "كلا المسارين جاهزان") — بعدها يملك المستخدم تحكماً
    // يدوياً كاملاً عبر السهم دون أن يقاومه هذا الأثر عند كل إعادة رسم
    if (!bothTracksReady || hasAutoCollapsedRef.current) return

    const timeoutId = setTimeout(() => {
      setIsUploadSectionExpanded(false)
      hasAutoCollapsedRef.current = true
    }, AUTO_COLLAPSE_DELAY_MS)

    return () => clearTimeout(timeoutId)
  }, [bothTracksReady])

  return (
    <aside className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex flex-col gap-3 border-b border-border p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
            <SlidersHorizontal size={12} aria-hidden="true" />
            {t('console.viewMode.heading')}
          </h2>
          <div className="flex flex-wrap items-center justify-end gap-1">
            <button
              type="button"
              aria-label={t('console.reading.open')}
              title={t('console.reading.hint')}
              onClick={onOpenReading}
              className="touch-hit flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-console transition-colors hover:bg-surface-elevated hover:text-console-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
            >
              <BookOpenText size={14} aria-hidden="true" />
              {t('console.reading.label')}
            </button>
            <button
              type="button"
              aria-label={t('console.glossary.open')}
              onClick={onOpenGlossary}
              className="touch-hit flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
            >
              <BookMarked size={14} aria-hidden="true" />
              {t('console.glossary.label')}
            </button>
            <IconButton aria-label={t('console.settings.open')} title={t('settings.panel.title')} onClick={onOpenSettings} className="h-8 w-8">
              <SlidersHorizontal size={14} aria-hidden="true" />
            </IconButton>
            <IconButton
              aria-label={isUploadSectionExpanded ? t('console.upload.hideSection') : t('console.upload.showSection')}
              aria-expanded={isUploadSectionExpanded}
              aria-controls="upload-controls-section"
              onClick={() => setIsUploadSectionExpanded((previous) => !previous)}
              className="h-8 w-8"
            >
              {isUploadSectionExpanded ? (
                <ChevronUp size={14} aria-hidden="true" />
              ) : (
                <ChevronDown size={14} aria-hidden="true" />
              )}
            </IconButton>
            <OverflowMenu
              label={t('console.menu.more')}
              items={[
                {
                  key: 'shortcuts',
                  label: t('console.menu.shortcuts'),
                  icon: <Keyboard size={14} aria-hidden="true" />,
                  onSelect: onOpenShortcutsHelp,
                },
                {
                  key: 'sidebar-position',
                  label:
                    sidebarPosition === 'left'
                      ? t('console.menu.sidebarToRight')
                      : t('console.menu.sidebarToLeft'),
                  icon: <ArrowLeftRight size={14} aria-hidden="true" />,
                  onSelect: onToggleSidebarPosition,
                  className: 'max-lg:hidden',
                },
              ]}
            />
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isUploadSectionExpanded && (
            <m.div
              key="upload-controls"
              id="upload-controls-section"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="overflow-hidden"
            >
              <div className="flex flex-col gap-3">
                <ViewModeToggle
                  value={viewMode}
                  onChange={onViewModeChange}
                  sourceLanguageCode={sourceTrack.languageCode}
                  translationLanguageCode={translationTrack.languageCode}
                />

                <BilingualFileRow state={bilingualUpload} onFileSelected={onUploadBilingual} />

                <div className="flex flex-col gap-2">
                  <SourceFileRow
                    track={sourceTrack}
                    accentClassName="bg-track-a"
                    onFileSelected={onUploadSource}
                    offsetControls={sourceControls}
                    languageControls={sourceLanguageControls}
                    languageAriaLabel={t('console.language.sourceTrack')}
                    rememberedFileName={rememberedSourceFileName}
                    getCurrentTime={getCurrentTime}
                    onSeek={onSeek}
                    onRetime={onRetimeSource}
                  />
                  <SourceFileRow
                    track={translationTrack}
                    accentClassName="bg-track-b"
                    onFileSelected={onUploadTranslation}
                    offsetControls={translationControls}
                    languageControls={translationLanguageControls}
                    languageAriaLabel={t('console.language.translationTrack')}
                    rememberedFileName={rememberedTranslationFileName}
                    getCurrentTime={getCurrentTime}
                    onSeek={onSeek}
                    onRetime={onRetimeTranslation}
                  />
                </div>

                <DownloadSubtitles sourceTrack={sourceTrack} translationTrack={translationTrack} slices={slices} />
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* صف موجز يظهر فقط عند الطي: يؤكد أن الملفات ما زالت محمّلة ويتيح
            التوسيع بلمسة واحدة، دون الحاجة لإعادة فتح كامل القسم للتأكد */}
        {!isUploadSectionExpanded && (
          <button
            type="button"
            onClick={() => setIsUploadSectionExpanded(true)}
            className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated/40 px-3 py-2 text-start transition-colors hover:bg-surface-elevated focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
          >
            <span className="flex min-w-0 items-center gap-3">
              <TrackStatusDot track={sourceTrack} accentClassName="bg-track-a" />
              <TrackStatusDot track={translationTrack} accentClassName="bg-track-b" />
            </span>
            <span className="flex shrink-0 items-center gap-1 text-xs text-text-muted">
              <ChevronDown size={11} aria-hidden="true" />
              {t('console.upload.collapsedLabel')}
            </span>
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2 px-3.5 pt-3">
        <div className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-console" aria-hidden="true" />
          <h2 className="text-xs font-medium text-text-muted">
            {t('console.segments.title', {
              count: isFilterActive ? `${filteredSlices.length}/${slices.length}` : slices.length,
            })}
          </h2>
        </div>

        {slices.length > 0 && (
          <div className="flex items-center gap-1">
            <div className="relative min-w-0 flex-1">
              <Search
                size={12}
                className="pointer-events-none absolute inset-s-2.5 top-1/2 -translate-y-1/2 text-text-muted"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={t('console.search.placeholder')}
                aria-label={t('console.search.label')}
                className="w-full rounded-md border border-border bg-surface-elevated py-1.5 ps-8 pe-8 text-xs text-text-primary placeholder:text-text-muted focus:border-console focus:outline-hidden focus:ring-1 focus:ring-console"
              />
              {searchQuery && (
                <IconButton
                  aria-label={t('common.clearSearch')}
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-e-1 top-1/2 h-6 w-6 -translate-y-1/2"
                >
                  <X size={12} aria-hidden="true" />
                </IconButton>
              )}
            </div>
            <IconButton
              aria-label={showBookmarksOnly ? t('console.bookmarks.showAll') : t('console.bookmarks.showOnly')}
              aria-pressed={showBookmarksOnly}
              onClick={() => setShowBookmarksOnly((current) => !current)}
              className={cn('h-8 w-8 shrink-0', showBookmarksOnly && 'bg-console/15 text-console')}
            >
              <Star size={14} className={showBookmarksOnly ? 'fill-current' : undefined} aria-hidden="true" />
            </IconButton>
          </div>
        )}
      </div>

      <TranscriptList
        slices={filteredSlices}
        getCurrentTime={getCurrentTime}
        viewMode={viewMode}
        revealedIndex={revealedIndex}
        bookmarkedIds={bookmarkedIds}
        onToggleBookmark={onToggleBookmark}
        isBookmarksOnly={showBookmarksOnly}
        onSeek={onSeek}
        translationLang={translationTrack.languageCode}
        sourceLang={sourceTrack.languageCode}
        isSearchActive={isSearchActive}
      />
    </aside>
  )
}

/** نقطة حالة مصغّرة لمسار واحد ضمن الصف الموجز — تُستخدم فقط في الحالة المطوية */
function TrackStatusDot({
  track,
  accentClassName,
}: {
  track: SubtitleTrackState
  accentClassName: string
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-text-secondary">
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          track.status === 'ready' ? accentClassName : 'bg-border',
        )}
        aria-hidden="true"
      />
      <span className="truncate">{track.languageLabel}</span>
    </span>
  )
}

interface BilingualFileRowProps {
  state: BilingualUploadState
  onFileSelected: (file: File) => void
}

/**
 * صف رفع ملف ثنائي اللغة — بديل مُدمج لرفع ملف واحد يحوي لغتين معاً
 * (كل مقطع بسطرين: مصدر وترجمة) بدل رفع ملفّين منفصلين. يُحمَّل الملف
 * مرّة واحدة ثم يُقسَّم داخلياً إلى المسارين بنفس التوقيت، فيظهران بنفس
 * تصميم التطبيق المعتاد في لوحة النص وفوق الفيديو.
 *
 * بصرياً مميّز بلون console الموحّد (بدل ألوان المسارين الذهبية/الفيروزية)
 * لأنه يُغذّي كليهما معاً ولا ينتمي لأحدهما دون الآخر
 */
function BilingualFileRow({ state, onFileSelected }: BilingualFileRowProps) {
  const { t } = useI18n()
  const fileInputRef = useRef<HTMLInputElement>(null)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // إفراغ القيمة فوراً يسمح بإعادة اختيار نفس الملف لاحقاً
    event.target.value = ''
    if (file) onFileSelected(file)
  }

  const { status, fileName, errorMessage, errorKey } = state

  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-console/40 bg-console/5 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Languages size={13} className="shrink-0 text-console" aria-hidden="true" />
          <span className="truncate text-[13px] font-medium text-text-primary">{t('console.bilingual.title')}</span>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-1 font-mono text-xs text-console transition-colors hover:text-console focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-console"
        >
          <Upload size={11} aria-hidden="true" />
          {fileName ? 'CHANGE' : 'UPLOAD'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={SUBTITLE_FILE_ACCEPT}
          className="sr-only"
          aria-label={t('console.bilingual.fileLabel')}
          onChange={handleChange}
        />
      </div>

      {status === 'ready' && fileName && (
        <p className="flex min-w-0 items-center gap-1 truncate text-xs text-success">
          <CheckCircle2 size={11} className="shrink-0" aria-hidden="true" />
          <span dir="auto" className="truncate">{fileName}</span>
        </p>
      )}
      {status === 'parsing' && (
        <p className="flex items-center gap-1 text-xs text-text-muted">
          <Loader2 size={11} className="animate-spin" aria-hidden="true" />
          {t('console.parsing')}
        </p>
      )}
      {status === 'error' && errorMessage && (
        <p role="alert" className="flex min-w-0 items-center gap-1 truncate text-xs text-error">
          <XCircle size={11} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{errorKey ? t(errorKey) : errorMessage}</span>
        </p>
      )}
      {status === 'idle' && (
        <p className="text-xs text-text-muted">
          {t('console.bilingual.hint')}
        </p>
      )}
    </div>
  )
}
