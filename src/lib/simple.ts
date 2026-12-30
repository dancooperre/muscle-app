import type { IconName } from '../components/Icon'
import { SETTINGS, type SettingId } from '../data/tabs'

/**
 * The simple layout (Dan, December 30, 2026: a test version first, then step by step into the app).
 * Off in the real app. `VITE_SIMPLE=1 npm run build` makes the test version. It only moves things: every feature stays.
 */
export const SIMPLE: boolean = import.meta.env.VITE_SIMPLE === '1'

/** Which of the questions is on the screen. After an answer the next one moves up, and after the last one it starts again. */
export const shownAsk = (full: readonly number[], at: number): number | undefined => (full.length ? full[at % full.length] : undefined)

// ---- parts of a tab (Dan, December 30, 2026: "the main category on top should just be a button", nobody wants to scroll that far)
export interface Part { id: string; label: string; icon: IconName; note?: string }
export const EAT_PARTS: Part[] = [
  { id: 'today', label: 'Today', icon: 'plan' }, { id: 'meals', label: 'Meals', icon: 'eat' }, { id: 'shakes', label: 'Shakes', icon: 'bolt' }, { id: 'you', label: 'My food', icon: 'user' },
]
export const PROGRESS_PARTS: Part[] = [
  { id: 'weight', label: 'Weight', icon: 'progress' }, { id: 'strength', label: 'Strength', icon: 'workout' }, { id: 'badges', label: 'Badges', icon: 'trophy' }, { id: 'body', label: 'Body', icon: 'user' },
]
/** The buttons on More. `sections` are the parts of the old long page, and simple.test.ts checks that none got lost. */
export const MORE_PARTS: (Part & { sections: SettingId[] })[] = [
  { id: 'you', label: 'Me', note: 'Goal, level, equipment', icon: 'user', sections: ['training'] },
  { id: 'plan', label: 'My plan', note: 'Plans, sport, holidays', icon: 'plan', sections: ['plan'] },
  { id: 'workouts', label: 'Workouts', note: 'Times, voice, timer', icon: 'workout', sections: ['times', 'gym'] },
  { id: 'tests', label: 'Tests', note: 'Maxes, sprints, form', icon: 'trophy', sections: [] },
  { id: 'food', label: 'Food', note: 'Allergies, family', icon: 'eat', sections: [] },
  { id: 'reminders', label: 'Reminders', note: 'What and when', icon: 'bell', sections: ['reminders'] },
  { id: 'calendar', label: 'Calendar', note: 'And your phone', icon: 'calendar', sections: ['phone'] },
  { id: 'look', label: 'Look', note: 'Colors, size, units', icon: 'sun', sections: ['look', 'units'] },
  { id: 'checks', label: 'Check-ins', note: 'Sleep, badges, streak', icon: 'check', sections: ['checks'] },
  { id: 'data', label: 'My data', note: 'Backup, update, erase', icon: 'lock', sections: ['data', 'updates', 'erase'] },
  { id: 'help', label: 'Help', note: 'How things work', icon: 'info', sections: [] },
  { id: 'about', label: 'About', note: 'Safety, privacy, ideas', icon: 'star', sections: [] },
]
/** The buttons that fit a word, by their name, their note or the settings inside. */
export const findParts = (q: string): Part[] => { const w = q.trim().toLowerCase(); return w ? MORE_PARTS.filter((x) => `${x.label} ${x.note} ${x.sections.map((s) => SETTINGS[s]).join(' ')}`.toLowerCase().includes(w)) : [] }
export const partIn = (list: readonly Part[], id: string | null): string | undefined => list.find((x) => x.id === id)?.id

const HOME: Record<string, string> = { 'meal-plan': 'meals', meals: 'meals', 'today-shake': 'shakes', 'default-shake': 'shakes', 'level-up': 'strength', sleep: 'body' }
/** The address of something Help or the walkthrough points at, now that a tab has parts. */
export function whereIs(path: string, target?: string): string {
  const part = path === '/more' ? MORE_PARTS.find((x) => x.sections.some((id) => `set-${id}` === target))?.id : path === '/eat' || path === '/progress' ? HOME[target ?? ''] : undefined
  return part ? `${path}?part=${part}` : path
}
/** Is there a page of ours to go back to? The test version keeps its own list of pages, outside the browser's. */
export const hasBack = (): boolean => SIMPLE || (window.history.state?.idx ?? 0) > 0
