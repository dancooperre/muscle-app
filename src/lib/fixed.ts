import LIST from '../data/fixed.json'
import { MAX_NOTE, isCode, type Note } from './feedback'

/**
 * "We fixed it" (Dan, December 23, 2026). A shared note carries a code. When it is fixed, that code goes in
 * src/data/fixed.json and comes to every phone with the update. The phone that has the note tells the person, and the
 * note leaves their list. No server, and nobody can see who wrote it.
 */
export interface Fix { code: string; /** what we did, in one plain line */ say: string }
const plain = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')
/** Reads the list kindly, because it can be edited by hand: a line that makes no sense is passed over. */
export function readFixes(v: unknown): Fix[] {
  return (Array.isArray(v) ? v : []).flatMap((x: unknown): Fix[] => {
    const { code, say } = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>
    return typeof code === 'string' && isCode(plain(code)) && typeof say === 'string' && say.trim() ? [{ code: plain(code), say: say.trim() }] : []
  })
}
export const FIXES = readFixes(LIST.fixed)

/** Their notes that are done, with what we did. */
export const doneNotes = (notes: Note[], fixes: Fix[] = FIXES): { note: Note; say: string }[] =>
  notes.flatMap((note) => { const f = note.code ? fixes.find((x) => x.code === note.code) : undefined; return f ? [{ note, say: f.say }] : [] })
/** Everything we did not get to yet. */
export const openNotes = (notes: Note[], fixes: Fix[] = FIXES): Note[] => { const done = new Set(doneNotes(notes, fixes).map((d) => d.note.id)); return notes.filter((n) => !done.has(n.id)) }

const AGAIN = 'Still not right: '
/** It did not help: the note goes back on their list as a new one to share, with a new code. */
export const stillThere = (notes: Note[], id: string, date: string): Note[] =>
  notes.map((n) => (n.id === id ? { id: n.id, kind: n.kind, date, text: `${n.text.startsWith(AGAIN) ? '' : AGAIN}${n.text}`.slice(0, MAX_NOTE) } : n))
