import type { IconName } from '../components/Icon'

// Notes people write to help build the app. They stay on the phone until the person shares them, and nothing is added about the person.
export const KINDS = {
  problem: { label: 'Report a problem', short: 'Problem', icon: 'info', ask: 'What went wrong, and on which screen?' },
  idea: { label: 'Share an idea', short: 'Idea', icon: 'star', ask: 'What should the app do, or do better?' },
  exercise: { label: 'Suggest an exercise', short: 'Exercise', icon: 'workout', ask: 'Which exercise, and what equipment does it use?' },
  sport: { label: 'Ask for a sport', short: 'Sport', icon: 'trophy', ask: 'Which sport, and which tests or runs do you do for it?' },
  recipe: { label: 'Suggest a recipe or shake', short: 'Recipe', icon: 'eat', ask: 'What is in it, and how do you make it?' },
} satisfies Record<string, { label: string; short: string; icon: IconName; ask: string }>
export type Kind = keyof typeof KINDS
export interface Note { id: string; kind: Kind; text: string; date: string; /** they shared it already */ sent?: boolean; /** goes with the shared note, so the app can tell them when it is done. Random, so it says nothing about them. */ code?: string }
export const MAX_NOTE = 1000

// no letters or numbers that look alike, because people may read a code out loud
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const isCode = (v: unknown): v is string => typeof v === 'string' && v.length === 7 && [...v].every((c) => LETTERS.includes(c))
export const newCode = (): string => [...crypto.getRandomValues(new Uint32Array(7))].map((n) => LETTERS[n % LETTERS.length]).join('')
/** Notes get their code the moment they are shared. */
export const withCodes = (notes: Note[]): Note[] => notes.map((n) => (n.code ? n : { ...n, code: newCode() }))

const isKind = (k: unknown): k is Kind => typeof k === 'string' && Object.hasOwn(KINDS, k)
export function cleanNotes(v: unknown): Note[] {
  return (Array.isArray(v) ? v : []).flatMap((n: unknown): Note[] => {
    if (typeof n !== 'object' || n === null) return []
    const { id, kind, text, date, sent, code } = n as Record<string, unknown>
    if (typeof id !== 'string' || !isKind(kind) || typeof text !== 'string' || !text.trim() || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return []
    return [{ id: id.slice(0, 40), kind, text: text.slice(0, MAX_NOTE), date, ...(sent === true ? { sent } : {}), ...(isCode(code) ? { code } : {}) }]
  }).slice(0, 200)
}
/** Exactly what is shared: the notes, their codes and the version of the app. Never a name, an age or a weight. */
export const shareText = (notes: Note[], version: string): string =>
  [...notes.map((n) => `${KINDS[n.kind].short}${n.code ? ` ${n.code}` : ''}: ${n.text.trim()}`), `App version: ${version}`].join('\n\n')
