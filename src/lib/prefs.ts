import type { AbsPrefs } from './abs'
import type { StartChoice } from './start'
import type { SpotAnswer } from './spot'

/** Gym mode and day-table settings, saved on the phone. */
export type DetailCol = 'weight' | 'rest' | 'move' | 'work' | 'speed' | 'tempo' | 'effort' | 'notes'
export const DETAIL_COLS: { id: DetailCol; label: string }[] = [
  { id: 'weight', label: 'Weight' }, { id: 'rest', label: 'Rest' }, { id: 'move', label: 'Move time' }, { id: 'work', label: 'Work time' },
  { id: 'speed', label: 'Speed and incline' }, { id: 'tempo', label: 'Tempo' }, { id: 'effort', label: 'Effort left' }, { id: 'notes', label: 'Notes' },
]
export interface Prefs { /** moves in a round and pace of the quick ab workout */ abs?: AbsPrefs; voice: boolean; beep: boolean; startTime: string; cols: DetailCol[]; /** group exercises for different muscles into rotations, on unless they switch it off */ rotate?: boolean; /** last answers on the start screen */ startChoice?: StartChoice; keepLight?: boolean; spot?: SpotAnswer; /** the start loop, on unless they switch it off */ handsFree?: boolean; /** the daily question about sleep and soreness, on unless switched off */ dayCheck?: boolean; /** weeks in a row on the Progress tab */ streaks?: boolean; /** the day streak, on unless switched off */ streak?: boolean; /** today on the app icon or in the notifications */ glance?: boolean; /** the next set on the lock screen (Android), on once notifications are allowed */ lockCard?: boolean; /** who trained along last time (first names, this phone only) */ crew?: string[] }
export const DEFAULT_PREFS: Prefs = { voice: true, beep: true, startTime: '18:00', cols: ['weight', 'rest'] }
