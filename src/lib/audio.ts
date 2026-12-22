/** Beeps, voice and vibration for gym mode. All optional, all safe when the phone does not support them. */
let ctx: AudioContext | undefined

/** Call from a tap, so the browser lets sound play. Also asks the phone to mix with music instead of stopping it. */
export function unlockAudio(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = 'transient'
  } catch { /* not supported */ }
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (AC && !ctx) ctx = new AC()
    void ctx?.resume()
  } catch { /* not supported */ }
}

export function beep(freq = 880, ms = 120): void {
  try {
    if (!ctx) return
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = freq
    g.gain.value = 0.15
    o.connect(g)
    g.connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + ms / 1000)
  } catch { /* not supported */ }
}

export function speak(text: string): void {
  try {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))
  } catch { /* not supported */ }
}

/** Android only. iPhone browsers cannot vibrate. */
export function buzz(ms = 200): void {
  try { navigator.vibrate?.(ms) } catch { /* not supported */ }
}

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window
export const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
