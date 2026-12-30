/**
 * The simple layout (Dan, December 30, 2026: a test version first, then step by step into the app).
 * Off in the real app. `VITE_SIMPLE=1 npm run build` makes the test version. It only moves things: every feature stays.
 */
export const SIMPLE: boolean = import.meta.env.VITE_SIMPLE === '1'

/** Which of the questions is on the screen. After an answer the next one moves up, and after the last one it starts again. */
export const shownAsk = (full: readonly number[], at: number): number | undefined => (full.length ? full[at % full.length] : undefined)
