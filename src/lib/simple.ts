import type { IconName } from '../components/Icon'
import { SETTINGS, type SettingId } from '../data/tabs'

/** `VITE_SIMPLE=1 npm run build` makes the test version: made-up people on one page, and every step of the layout on. */
export const TEST: boolean = import.meta.env.VITE_SIMPLE === '1'
/**
 * The simple layout (Dan, January 1, 2027: "start implementing the better test app"). It goes live one step at a time, and only moves things: every feature stays.
 * 1 Plan and Workout, 2 five tabs with the settings behind a gear, 3 parts and buttons on the other tabs, 4 week, month, year and total.
 */
const LIVE: number = TEST ? 4 : 4
export const STEP = { plan: LIVE >= 1, tabs: LIVE >= 2, parts: LIVE >= 3, spans: LIVE >= 4 }

/** Which of the questions is on the screen. After an answer the next one moves up, and after the last one it starts again. */
export const shownAsk = (full: readonly number[], at: number): number | undefined => (full.length ? full[at % full.length] : undefined)

// ---- parts of a tab (Dan, December 30, 2026: "the main category on top should just be a button", nobody wants to scroll that far)
export interface Part { id: string; label: string; icon: IconName; note?: string }
export const EAT_PARTS: Part[] = [
  { id: 'today', label: 'Today', icon: 'plan' }, { id: 'meals', label: 'Meals', icon: 'eat' }, { id: 'shakes', label: 'Shakes', icon: 'bolt' }, { id: 'you', label: 'My food', icon: 'user' },
]
export const PROGRESS_PARTS: Part[] = [
  { id: 'weight', label: 'Weight', icon: 'progress' }, { id: 'strength', label: 'Strength', icon: 'workout' }, { id: 'goals', label: 'Goals', icon: 'target' }, { id: 'body', label: 'Body', icon: 'user' },
]
/** What the settings are called: a gear at the top right in the simple layout, and the More tab in the real app. */
export const SETTINGS_NAME = STEP.tabs ? 'Settings' : 'More'
/** The tabs that show the gear. */
export const GEAR_ON = ['/plan', '/workout', '/exercises', '/eat', '/progress']
/** The 6 buttons in Settings. `sections` are the parts of the old long page, in order, and simple.test.ts checks that none got lost. */
export const MORE_PARTS: (Part & { sections: SettingId[] })[] = [
  { id: 'plan', label: 'My plan', note: 'Goal, equipment, sport', icon: 'plan', sections: ['plan', 'training'] },
  { id: 'workouts', label: 'Workouts', note: 'Times, voice, timer', icon: 'workout', sections: ['gym', 'times'] },
  { id: 'look', label: 'Look', note: 'Colors, units, streak', icon: 'sun', sections: ['look', 'units', 'checks'] },
  { id: 'reminders', label: 'Reminders', note: 'And your calendar', icon: 'bell', sections: ['reminders', 'phone'] },
  { id: 'data', label: 'My data', note: 'Backup, update, erase', icon: 'lock', sections: ['data', 'updates', 'erase'] },
  { id: 'help', label: 'Help', note: 'Safety, privacy, ideas', icon: 'info', sections: [] },
]
/** The buttons that fit a word, by their name, their note or the settings inside. */
export const findParts = (q: string): Part[] => { const w = q.trim().toLowerCase(); return w ? MORE_PARTS.filter((x) => `${x.label} ${x.note} ${x.sections.map((s) => SETTINGS[s]).join(' ')}`.toLowerCase().includes(w)) : [] }
export const partIn = (list: readonly Part[], id: string | null): string | undefined => list.find((x) => x.id === id)?.id

const HOME: Record<string, string> = { 'meal-plan': 'meals', meals: 'meals', 'today-shake': 'shakes', 'default-shake': 'shakes', 'level-up': 'strength', sleep: 'body', goals: 'goals', powder: 'today', 'follow-plan': 'you' }
/** The address of something Help or the walkthrough points at, now that a tab has parts. */
export function whereIs(path: string, target?: string, step: { tabs: boolean; parts: boolean } = STEP): string {
  const part = path === '/more' ? step.tabs && (target === 'powder' ? 'plan' : MORE_PARTS.find((x) => x.sections.some((id) => `set-${id}` === target))?.id) : step.parts && (path === '/eat' || path === '/progress') ? HOME[target ?? ''] : undefined
  return part ? `${path}?part=${part}` : path
}
/** Is there a page of ours to go back to? The test version keeps its own list of pages, outside the browser's. */
export const hasBack = (): boolean => TEST || (window.history.state?.idx ?? 0) > 0
