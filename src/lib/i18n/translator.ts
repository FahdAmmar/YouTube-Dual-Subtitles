export type MessageParams = Readonly<Record<string, string | number>>
export type Catalog = Readonly<Record<string, string>>

export interface Translator {
  /** The message for `key`, with `{name}` placeholders filled in; the key itself when no catalog has it */
  t: (key: string, params?: MessageParams) => string
  /** Picks `<baseKey>.<category>` for `count` (zero/one/two/few/many/other), falling back to `<baseKey>.other` */
  tp: (baseKey: string, count: number, params?: MessageParams) => string
}

const PLACEHOLDER_PATTERN = /\{(\w+)\}/g

/** Unknown placeholders stay visible as written, so a mistake shows up on screen instead of as a silent blank */
export function interpolate(template: string, params?: MessageParams): string {
  if (!params) return template
  return template.replace(PLACEHOLDER_PATTERN, (match, name: string) => {
    const value = params[name]
    return value === undefined ? match : String(value)
  })
}

export function getPluralCategory(locale: string, count: number): Intl.LDMLPluralRule {
  try {
    return new Intl.PluralRules(locale).select(count)
  } catch {
    // An engine without this locale: the one/other split still covers the two languages the app ships
    return count === 1 ? 'one' : 'other'
  }
}

function findMessage(chain: readonly Catalog[], key: string): string | undefined {
  for (const catalog of chain) {
    if (Object.prototype.hasOwnProperty.call(catalog, key)) return catalog[key]
  }
  return undefined
}

/**
 * `chain` is ordered by priority: the active language first, then the languages to fall back to. A key that is in
 * none of them is reported once through `onMissing` and returned as is, so the UI shows the key rather than nothing.
 */
export function createTranslator(
  locale: string,
  chain: readonly Catalog[],
  onMissing?: (key: string) => void,
): Translator {
  const reported = new Set<string>()
  function lookup(key: string): string | undefined {
    const message = findMessage(chain, key)
    if (message === undefined && onMissing && !reported.has(key)) {
      reported.add(key)
      onMissing(key)
    }
    return message
  }

  return {
    t: (key, params) => {
      const message = lookup(key)
      return message === undefined ? key : interpolate(message, params)
    },
    tp: (baseKey, count, params) => {
      const category = getPluralCategory(locale, count)
      const message = findMessage(chain, `${baseKey}.${category}`) ?? lookup(`${baseKey}.other`)
      return message === undefined ? `${baseKey}.other` : interpolate(message, { count, ...params })
    },
  }
}
