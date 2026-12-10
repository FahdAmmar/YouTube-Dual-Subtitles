let cachedSupport: boolean | null = null

/**
 * Whether a page may set the volume of a video at all. iOS and iPadOS Safari ignore `volume` (it always reads 1;
 * only the hardware buttons change it), and the YouTube and Vimeo players inside the page run into the same limit.
 * Muting still works there, so the interface shows only the mute button on such devices instead of a slider that
 * does nothing. The probe runs once; if it cannot run, the volume is assumed to be adjustable.
 */
export function isVolumeAdjustable(): boolean {
  if (cachedSupport !== null) return cachedSupport
  try {
    const probe = document.createElement('video')
    probe.volume = 0.5
    cachedSupport = Math.abs(probe.volume - 0.5) < 0.01
  } catch {
    cachedSupport = true
  }
  return cachedSupport
}

/** For tests: forget the probe result so the next call measures again */
export function resetVolumeSupportProbe(): void {
  cachedSupport = null
}
