import { describe, it, expect, vi } from 'vitest'
import { createTranslator, getPluralCategory, interpolate } from './translator'

describe('interpolate', () => {
  it('fills named placeholders, including numbers and repeated ones', () => {
    expect(interpolate('{name} has {count} items ({count})', { name: 'List', count: 3 })).toBe('List has 3 items (3)')
  })

  it('leaves an unknown placeholder visible instead of printing "undefined"', () => {
    expect(interpolate('Hello {name}', {})).toBe('Hello {name}')
    expect(interpolate('Hello {name}')).toBe('Hello {name}')
  })

  it('does not treat a replacement value as a template (no double expansion)', () => {
    expect(interpolate('{a}', { a: '{b}', b: 'x' })).toBe('{b}')
  })
})

describe('getPluralCategory', () => {
  it('follows the rules of the language', () => {
    expect(getPluralCategory('en', 1)).toBe('one')
    expect(getPluralCategory('en', 2)).toBe('other')
    expect(getPluralCategory('ar', 1)).toBe('one')
    expect(getPluralCategory('ar', 2)).toBe('two')
    expect(getPluralCategory('ar', 5)).toBe('few')
    expect(getPluralCategory('ar', 11)).toBe('many')
  })
})

describe('createTranslator', () => {
  const active = { greeting: 'مرحباً {name}', 'files.one': 'ملف', 'files.other': 'ملفات' }
  const fallback = { greeting: 'Hello {name}', onlyInFallback: 'Fallback text' }

  it('translates with the active catalog first', () => {
    const { t } = createTranslator('ar', [active, fallback])
    expect(t('greeting', { name: 'سارة' })).toBe('مرحباً سارة')
  })

  it('falls back to the next catalog for a key the active one lacks', () => {
    const { t } = createTranslator('ar', [active, fallback])
    expect(t('onlyInFallback')).toBe('Fallback text')
  })

  it('returns the key itself and reports it once when no catalog has it', () => {
    const onMissing = vi.fn()
    const { t } = createTranslator('ar', [active, fallback], onMissing)
    expect(t('nope')).toBe('nope')
    expect(t('nope')).toBe('nope')
    expect(onMissing).toHaveBeenCalledTimes(1)
    expect(onMissing).toHaveBeenCalledWith('nope')
  })

  it('is not fooled by keys that exist on Object.prototype', () => {
    const { t } = createTranslator('en', [{ a: 'A' }])
    expect(t('constructor')).toBe('constructor')
    expect(t('toString')).toBe('toString')
  })

  it('picks the plural form for the count and fills in {count}', () => {
    const catalog = { 'items.one': '{count} item', 'items.other': '{count} items' }
    const { tp } = createTranslator('en', [catalog])
    expect(tp('items', 1)).toBe('1 item')
    expect(tp('items', 4)).toBe('4 items')
    expect(tp('items', 0)).toBe('0 items')
  })

  it('uses the "other" form when the language has a category the catalog does not define', () => {
    // Arabic distinguishes 2, 3-10 and 11-99, but a catalog may only provide one/other
    const { tp } = createTranslator('ar', [{ 'files.one': 'ملف', 'files.other': 'ملفات' }])
    expect(tp('files', 1)).toBe('ملف')
    expect(tp('files', 2)).toBe('ملفات')
    expect(tp('files', 7)).toBe('ملفات')
    expect(tp('files', 20)).toBe('ملفات')
  })

  it('uses a dedicated category form when the catalog defines it', () => {
    const { tp } = createTranslator('ar', [{ 'files.two': 'ملفان', 'files.other': 'ملفات' }])
    expect(tp('files', 2)).toBe('ملفان')
  })

  it('reports a plural key that is missing everywhere', () => {
    const onMissing = vi.fn()
    const { tp } = createTranslator('en', [{}], onMissing)
    expect(tp('ghost', 3)).toBe('ghost.other')
    expect(onMissing).toHaveBeenCalledWith('ghost.other')
  })
})
