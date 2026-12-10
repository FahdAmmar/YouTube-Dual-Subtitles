import { describe, it, expect } from 'vitest'
import { resolveMessage } from './localizedMessage'
import { loadCatalog, translateIn } from './runtime'

await Promise.all([loadCatalog('ar'), loadCatalog('en')])

describe('resolveMessage', () => {
  it('is null when there is no message', () => {
    expect(resolveMessage((key) => key, null)).toBeNull()
  })

  it('translates a key with the translator it is given, so the same message follows the language', () => {
    expect(resolveMessage((key) => translateIn('ar', key), { key: 'common.close' })).toBe('إغلاق')
    expect(resolveMessage((key) => translateIn('en', key), { key: 'common.close' })).toBe('Close')
  })

  it('passes provider-written text through untouched', () => {
    expect(resolveMessage((key) => key, { text: 'Private video' })).toBe('Private video')
  })
})
