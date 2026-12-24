import { HOLIDAYS, SEASONS, type Holiday, type HolidayId, type Season, type SeasonId } from '../data/holidays'
import type { DayPlan } from './week'

// Holidays: which ones are days off, and which look the app wears. A person can change every one of them.

/** Saved in planner.holidays. Nothing saved means the normal days off. */
export interface HolidayPrefs { /** the holidays they have off, when they changed the list */ off?: HolidayId[]; /** dates they train on anyway */ train?: string[] }
export const HOLIDAY_IDS = Object.keys(HOLIDAYS) as HolidayId[]
export const SEASON_IDS = Object.keys(SEASONS) as SeasonId[]
export const holiday = (id: HolidayId): Holiday => HOLIDAYS[id]
export const season = (id: SeasonId): Season => SEASONS[id]
export const NORMAL_OFF: HolidayId[] = HOLIDAY_IDS.filter((id) => holiday(id).off)

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parts = (s: string) => s.split('-').map(Number)

/** Every holiday on this date. */
export const holidaysAt = (date: string): HolidayId[] => { const [y] = parts(date); return HOLIDAY_IDS.filter((id) => iso(holiday(id).when(y)) === date) }
/** A day can be two at once, such as Juneteenth on Father's Day: the one that is a day off goes first. */
export function holidayOn(date: string, prefs?: HolidayPrefs): HolidayId | undefined {
  const all = holidaysAt(date), off = prefs?.off ?? NORMAL_OFF
  return all.find((id) => off.includes(id)) ?? all[0]
}
/** Is this date a day off because of a holiday? */
export function holidayOff(date: string, prefs?: HolidayPrefs): HolidayId | undefined {
  const id = holidayOn(date, prefs)
  return id && (prefs?.off ?? NORMAL_OFF).includes(id) && !prefs?.train?.includes(date) ? id : undefined
}
/** The weekdays (0 = Monday) of one week that are off. */
export function holidaysOff(key: string, prefs?: HolidayPrefs): number[] {
  const [y, m, d] = parts(key)
  return [0, 1, 2, 3, 4, 5, 6].filter((n) => holidayOff(iso(new Date(y, m - 1, d + n)), prefs))
}
/** The next time each holiday comes, soonest first. */
export function upcoming(today: string): { id: HolidayId; date: string }[] {
  const [y] = parts(today)
  return HOLIDAY_IDS.map((id) => ({ id, date: [y, y + 1].map((n) => iso(holiday(id).when(n))).find((x) => x >= today)! })).sort((a, b) => (a.date < b.date ? -1 : 1))
}
/** The look for a day, if there is one. */
export function seasonOn(date: string): SeasonId | undefined {
  const [y] = parts(date)
  return SEASON_IDS.find((id) => [y - 1, y].some((n) => iso(season(id).from(n)) <= date && date <= iso(season(id).to(n))))
}

/** They want to train on a holiday. The day opens again, and when no workout falls on it, the next one of the week comes to it. */
export function trainOn(prefs: HolidayPrefs | undefined, date: string, weekWith: (h: HolidayPrefs) => DayPlan[], busy: (d: DayPlan) => boolean): { prefs: HolidayPrefs; from?: string } {
  const next = { ...prefs, train: [...new Set([...(prefs?.train ?? []), date])].sort().slice(-60) }, days = weekWith(next)
  if (days.find((d) => d.date === date)?.focus !== 'Rest') return { prefs: next }
  return { prefs: next, from: days.find((d) => d.date > date && d.focus !== 'Rest' && !busy(d))?.date }
}

export function cleanHolidays(v: unknown): HolidayPrefs | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined
  const r = v as Record<string, unknown>
  const out: HolidayPrefs = {
    ...(Array.isArray(r.off) ? { off: HOLIDAY_IDS.filter((id) => (r.off as unknown[]).includes(id)) } : {}),
    ...(Array.isArray(r.train) ? { train: r.train.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-60) } : {}),
  }
  return out.off || out.train?.length ? out : undefined
}
