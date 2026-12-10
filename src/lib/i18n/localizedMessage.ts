import type { MessageKey } from './runtime'

/**
 * A message that is shown later than it is produced (a player's load error, a failed upload): kept as a message key,
 * or as text the provider wrote itself, and turned into the current language when it is rendered, so it follows a
 * change of the interface language instead of staying in the language it was created in.
 */
export type LocalizedMessage = { key: MessageKey } | { text: string }

export function resolveMessage(t: (key: MessageKey) => string, message: LocalizedMessage | null): string | null {
  if (!message) return null
  return 'key' in message ? t(message.key) : message.text
}
