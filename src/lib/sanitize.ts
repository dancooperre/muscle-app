/**
 * Saved data can be damaged (an old version, a bad import, a browser glitch).
 * This keeps everything that is valid and drops only what would crash the app.
 */
type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, min: number, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined)
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (list.includes(v as T) ? (v as T) : undefined)
const strings = (v: unknown): string[] | undefined => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined)
const numbers = (v: unknown): number[] | undefined => (Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1000) : undefined)
const ymd = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v + 'T00:00:00').getTime())

export function sanitizeProfile(raw: unknown): Obj {
  if (!isObj(raw)) return {}
  const out: Obj = { ...raw }
  const set = (k: string, v: unknown) => { if (v === undefined) delete out[k]; else out[k] = v }
  set('sex', oneOf(raw.sex, ['male', 'female'] as const))
  set('goal', oneOf(raw.goal, ['lean', 'hard', 'cut'] as const))
  set('level', oneOf(raw.level, ['new', 'beginner', 'intermediate', 'advanced'] as const))
  set('focus', oneOf(raw.focus, ['upper', 'lower', 'both'] as const))
  set('appetite', oneOf(raw.appetite, ['small', 'normal', 'big'] as const))
  set('budget', oneOf(raw.budget, ['low', 'medium', 'high'] as const))
  set('phone', oneOf(raw.phone, ['iphone', 'android', 'other'] as const))
  set('calendar', oneOf(raw.calendar, ['google', 'apple', 'outlook', 'none', 'other'] as const))
  set('remindCount', oneOf(raw.remindCount, ['morning', 'workouts', 'everything'] as const))
  set('liftOnTop', oneOf(raw.liftOnTop, ['yes', 'lighter', 'no'] as const))
  set('age', num(raw.age, 10, 100))
  set('heightCm', num(raw.heightCm, 100, 250))
  set('weightKg', num(raw.weightKg, 20, 400))
  set('daysPerWeek', num(raw.daysPerWeek, 1, 7))
  set('sessionMins', num(raw.sessionMins, 10, 240))
  set('meals', num(raw.meals, 1, 10))
  set('activeDays', num(raw.activeDays, 0, 7))
  set('activeMins', num(raw.activeMins, 0, 600))
  for (const k of ['name', 'activityOther', 'dislikes', 'phoneOther', 'calendarOther', 'remindOther']) if (k in raw && typeof raw[k] !== 'string') delete out[k]
  for (const k of ['activeNow', 'dairyFree']) if (k in raw && typeof raw[k] !== 'boolean') delete out[k]
  for (const k of ['equipment', 'injuries', 'activities', 'remindMethods']) set(k, strings(raw[k]))
  for (const k of ['platesKg', 'dumbbellsKg', 'kettlebellsKg', 'activeWhich']) set(k, numbers(raw[k]))
  return out
}

const plain = (v: unknown, keep: (val: unknown) => boolean = () => true): Obj =>
  isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => keep(x))) : {}

/** Returns a copy of saved state that is safe to load. */
export function sanitizeState(raw: unknown): Obj {
  if (!isObj(raw)) return {}
  const s: Obj = { ...raw }
  s.profile = sanitizeProfile(raw.profile)
  s.logs = Array.isArray(raw.logs) ? raw.logs.filter((l) => isObj(l) && ymd(l.date) && typeof l.id === 'string') : []
  s.weeks = plain(raw.weeks, (w) => isObj(w) && Array.isArray(w.sportsDays) && typeof w.kcalAdjust === 'number')
  s.sessions = plain(raw.sessions, (x) => isObj(x) && ymd(x.date) && Array.isArray(x.exercises) && x.exercises.every((e) => isObj(e) && typeof e.exId === 'string' && Array.isArray(e.sets) && Array.isArray(e.plan)))
  s.progress = plain(raw.progress, isObj)
  s.swaps = plain(raw.swaps, (x) => typeof x === 'string')
  s.moves = plain(raw.moves, (x) => typeof x === 'string')
  s.connections = plain(raw.connections, isObj)
  if (s.programStart !== undefined && !ymd(s.programStart)) delete s.programStart
  if (s.units !== 'metric' && s.units !== 'imperial') delete s.units
  for (const k of ['done', 'unitsSet']) if (k in s && typeof s[k] !== 'boolean') delete s[k]
  if (typeof s.step !== 'number' || !Number.isFinite(s.step) || s.step < 0) s.step = 0
  return s
}
