import { create } from 'zustand'

/** A short line at the bottom that stays while the screen moves on, so people know that something was saved. */
interface Toast { text?: string; n: number }
export const useToast = create<Toast>(() => ({ n: 0 }))
export const toast = (text: string): void => useToast.setState((s) => ({ text, n: s.n + 1 }))
/** Long enough to read it, 2.5 to 7 seconds. */
export const toastMs = (text: string): number => Math.min(7000, Math.max(2500, 1200 + text.length * 55))
