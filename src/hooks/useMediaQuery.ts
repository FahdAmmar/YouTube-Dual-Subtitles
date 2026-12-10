import { useCallback, useSyncExternalStore } from 'react'

function getMediaQueryList(query: string): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null
  return window.matchMedia(query)
}

/** Whether a CSS media query currently matches, following changes (a resize, a rotation). False where matchMedia is missing. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = getMediaQueryList(query)
      if (!list) return () => {}
      if (typeof list.addEventListener === 'function') {
        list.addEventListener('change', notify)
        return () => list.removeEventListener('change', notify)
      }
      // Older Safari only knows the deprecated pair
      list.addListener(notify)
      return () => list.removeListener(notify)
    },
    [query],
  )
  const getSnapshot = useCallback(() => getMediaQueryList(query)?.matches ?? false, [query])
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
