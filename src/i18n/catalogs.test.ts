import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { ar } from './locales/ar'
import { en } from './locales/en'

const arabicLetters = /[\u0600-\u06FF]/
const placeholdersOf = (message: string): string[] =>
  [...message.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').sort()

const arMessages = ar as Record<string, string>
const enMessages = en as Record<string, string>
const keys = Object.keys(arMessages)

describe('message catalogs', () => {
  it('define exactly the same keys in Arabic and English', () => {
    expect(Object.keys(enMessages).sort()).toEqual([...keys].sort())
  })

  it('have no empty message', () => {
    for (const key of keys) {
      expect(arMessages[key]?.trim(), `ar ${key}`).not.toBe('')
      expect(enMessages[key]?.trim(), `en ${key}`).not.toBe('')
    }
  })

  it('use the same {placeholders} in both languages, so no value is lost in one of them', () => {
    for (const key of keys) {
      // {count} is filled in for every plural message, and a "one" form may write the number out instead
      const isPlural = /\.(one|other)$/.test(key)
      const withoutCount = (names: string[]) => (isPlural ? names.filter((name) => name !== 'count') : names)
      const arPlaceholders = withoutCount(placeholdersOf(arMessages[key] ?? ''))
      const enPlaceholders = withoutCount(placeholdersOf(enMessages[key] ?? ''))
      expect(enPlaceholders, key).toEqual(arPlaceholders)
    }
  })

  it('give every plural "one" form a matching "other" form', () => {
    for (const key of keys.filter((candidate) => candidate.endsWith('.one'))) {
      const base = key.slice(0, -'.one'.length)
      expect(keys, `${key} needs ${base}.other`).toContain(`${base}.other`)
    }
  })

  it('keep the English interface free of Arabic text', () => {
    const offenders = keys.filter((key) => arabicLetters.test(enMessages[key] ?? ''))
    expect(offenders).toEqual([])
  })

  it('are all used: no message is left behind in the catalog after the code that showed it changed', () => {
    const sources: string[] = []
    function collect(directory: string) {
      for (const name of readdirSync(directory)) {
        const path = join(directory, name)
        if (statSync(path).isDirectory()) {
          if (name === 'locales' || name === '__tests__') continue
          collect(path)
        } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
          sources.push(readFileSync(path, 'utf8'))
        }
      }
    }
    collect(join(process.cwd(), 'src'))
    const code = sources.join('\n')
    // A plural message is used through its base name (`tp('base', n)`)
    const unused = keys.filter((key) => !code.includes(`'${key}'`) && !code.includes(`'${key.replace(/\.(zero|one|two|few|many|other)$/, '')}'`))
    expect(unused).toEqual([])
  })
})
