import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { STORAGE_KEYS } from '@/constants/theme.constants'

/** Reads index.html from the project root (tests run from there) */
const indexHtml = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')

// index.html cannot import constants, so its inline script repeats the storage keys: this keeps them in step
describe('index.html boot script', () => {
  it('reads the same keys the app writes, so the first paint already has the saved theme and language', () => {
    expect(indexHtml).toContain(`'${STORAGE_KEYS.THEME}'`)
    expect(indexHtml).toContain(`'${STORAGE_KEYS.LANGUAGE}'`)
  })

  it('only accepts the supported languages and sets a matching direction', () => {
    expect(indexHtml).toContain("language === 'en' || language === 'ar'")
    expect(indexHtml).toContain("language === 'ar' ? 'rtl' : 'ltr'")
  })
})
