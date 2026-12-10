import { arCommon } from './ar/common'
import { arApp } from './ar/app'
import { arLanguage } from './ar/language'
import { arSettings } from './ar/settings'
import { arFormat } from './ar/format'
import { arShortcuts } from './ar/shortcuts'
import { arVideo } from './ar/video'
import { arSubtitles } from './ar/subtitles'
import { arConsole } from './ar/console'
import { arReading } from './ar/reading'

/** The source catalog: its keys define `MessageKey`, and the English catalog must provide every one of them */
export const ar = {
  ...arCommon,
  ...arApp,
  ...arLanguage,
  ...arSettings,
  ...arFormat,
  ...arShortcuts,
  ...arVideo,
  ...arSubtitles,
  ...arConsole,
  ...arReading,
} as const
