import type { ar } from './ar'
import { enCommon } from './en/common'
import { enApp } from './en/app'
import { enLanguage } from './en/language'
import { enSettings } from './en/settings'
import { enFormat } from './en/format'
import { enShortcuts } from './en/shortcuts'
import { enVideo } from './en/video'
import { enSubtitles } from './en/subtitles'
import { enConsole } from './en/console'
import { enReading } from './en/reading'

export const en: Record<keyof typeof ar, string> = {
  ...enCommon,
  ...enApp,
  ...enLanguage,
  ...enSettings,
  ...enFormat,
  ...enShortcuts,
  ...enVideo,
  ...enSubtitles,
  ...enConsole,
  ...enReading,
}
