import { atTime, isTime, mins, type Span } from './freetime'
import { addDays, parseYmd, weekdayIndex, ymd } from './week'

/** Something they typed in themselves: once on `date`, or every week on `days` (0 = Monday). */
export interface MyEvent { id: string; title: string; date?: string; days?: number[]; start: string; end?: string; /** minutes before, or no reminder */ lead?: number; /** a shopping trip: the shopping list goes with it */ shop?: true }
/** One event from a calendar file they chose. Repeating ones are written out, so nothing has to be worked out later. */
export interface FileEvent { t: string; s: number; e: number; /** all day */ day?: true; /** they marked it as free */ free?: true }
export interface CalFile { /** the day they imported it */ at: string; events: FileEvent[] }
/** One event on one day, from either place. */
export interface Occ { title: string; start: number; end: number; day?: true; free?: true; lead?: number; /** id of their own event */ id?: string; shop?: true }
export interface MyCal { mine?: MyEvent[]; file?: CalFile; /** calendars they linked (callinks.ts) */ links?: { events: FileEvent[] }[] }
/** Everything from their other calendars. One that is in two places, such as a file and a link, shows once. */
const others = (c: MyCal): FileEvent[] => {
  const seen = new Set<string>()
  return [...(c.links ?? []).flatMap((l) => l.events), ...(c.file?.events ?? [])].filter((e) => { const k = `${e.s} ${e.e} ${e.t}`; return !seen.has(k) && !!seen.add(k) })
}

/** How far ahead a file is read. They import a new one every week or so. */
export const FILE_WEEKS = 8
export const FILE_LEAD = 30
const HOUR = 3600_000, MAX = 800

const spanOf = (date: string, e: MyEvent): Span => {
  const start = atTime(date, e.start)
  if (!e.end) return { start, end: start + HOUR }
  return { start, end: atTime(mins(e.end) > mins(e.start) ? date : ymd(addDays(parseYmd(date), 1)), e.end) }
}
/** Everything on these days, oldest first. */
export function eventsOn(c: MyCal, dates: string[]): Occ[] {
  if (!dates.length) return []
  const from = atTime(dates[0], '00:00'), to = atTime(ymd(addDays(parseYmd(dates[dates.length - 1]), 1)), '00:00')
  const mine = dates.flatMap((d) => (c.mine ?? []).filter((e) => (e.date ? e.date === d : e.days?.includes(weekdayIndex(parseYmd(d))))).map((e): Occ => ({ title: e.title, ...spanOf(d, e), id: e.id, ...(e.lead !== undefined ? { lead: e.lead } : {}), ...(e.shop ? { shop: true } : {}) })))
  const file = others(c).filter((e) => e.e > from && e.s < to).map((e): Occ => ({ title: e.t, start: e.s, end: e.e, ...(e.day ? { day: true } : { lead: FILE_LEAD }), ...(e.free ? { free: true } : {}) }))
  return [...mine, ...file].sort((a, b) => a.start - b.start || a.end - b.end)
}
/** When they are busy. Undefined when they never told us anything, so we do not say they are free. */
export function busyOf(c: MyCal, dates: string[]): Span[] | undefined {
  if (!c.mine?.length && !c.file && !c.links?.length) return undefined
  return eventsOn(c, dates).filter((e) => !e.day && !e.free).map(({ start, end }) => ({ start, end }))
}
/** A file from a week ago misses what is new. */
export const isOld = (f: CalFile | undefined, today: string): boolean => !!f && ymd(addDays(parseYmd(f.at), 6)) <= today

// ---- reading a calendar file, on this phone --------------------------------------------------------------
export class NotACalendar extends Error {}
/** The calendars in a file: an .ics, or the .zip Google makes with one .ics for each calendar. */
export async function icsTexts(name: string, bytes: Uint8Array): Promise<string[]> {
  const text = (b: Uint8Array) => new TextDecoder().decode(b)
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return [text(bytes)]
  const { unzipSync } = await import('fflate')
  let size = 0
  const files = unzipSync(bytes, { filter: (f) => /\.ics$/i.test(f.name) && (size += f.originalSize) < 40_000_000 })
  if (!Object.keys(files).length) throw new NotACalendar(name)
  return Object.values(files).map(text)
}
/** The events of these calendars from `now` until 8 weeks later. Workouts that came from this app are left out. */
export async function readIcs(texts: string[], now: Date): Promise<FileEvent[]> {
  const { default: ICAL } = await import('ical.js')
  const from = atTime(ymd(now), '00:00'), to = from + FILE_WEEKS * 7 * 24 * HOUR, out: FileEvent[] = []
  type Item = InstanceType<typeof ICAL.Event>
  type Time = InstanceType<typeof ICAL.Time>
  let calendars = 0
  for (const text of texts) {
    let roots: InstanceType<typeof ICAL.Component>[]
    try { const j = ICAL.parse(text); roots = (Array.isArray(j[0]) ? j : [j]).map((x: unknown) => new ICAL.Component(x as never)) } catch { continue }
    for (const root of roots) {
      if (root.name !== 'vcalendar') continue
      calendars++
      if (String(root.getFirstPropertyValue('x-wr-calname') ?? '') === CAL_NAME) continue
      for (const z of root.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(z)
      const all = root.getAllSubcomponents('vevent').map((c) => new ICAL.Event(c)), masters = new Set(all.filter((e) => !e.isRecurrenceException()).map((e) => e.uid))
      const push = (e: Item, start: Time, end: Time) => {
        const off = String(e.component.getFirstPropertyValue('status') ?? '').toUpperCase() === 'CANCELLED', s = start.toJSDate().getTime(), stop = Math.max(end.toJSDate().getTime(), s)
        if (off || s >= to || (stop <= from && s < from)) return
        const free = String(e.component.getFirstPropertyValue('transp') ?? '').toUpperCase() === 'TRANSPARENT'
        out.push({ t: (e.summary || 'Busy').trim().slice(0, 80), s, e: stop, ...(start.isDate ? { day: true } : {}), ...(free ? { free: true } : {}) })
      }
      for (const e of all) {
        if (e.uid?.endsWith('@muscle-app')) continue
        try {
          if (e.isRecurrenceException() && masters.has(e.uid)) continue // its series already has it
          if (!e.isRecurring()) { push(e, e.startDate, e.endDate); continue }
          const it = e.iterator()
          for (let n = 0, at = it.next(); at && n < 30_000; n++, at = it.next()) {
            if (at.toJSDate().getTime() >= to + 7 * 24 * HOUR) break
            const x = e.getOccurrenceDetails(at)
            push(x.item, x.startDate, x.endDate)
          }
        } catch { /* one broken event does not spoil the rest */ }
      }
    }
  }
  if (!calendars) throw new NotACalendar('ics')
  return out.sort((a, b) => a.s - b.s).slice(0, MAX)
}
/** The name of the calendar we make in Google Calendar. */
export const CAL_NAME = 'Muscle App'

// ---- saved data ------------------------------------------------------------------------------------------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
export function cleanMine(raw: unknown): MyEvent[] {
  return (Array.isArray(raw) ? raw : []).flatMap((v): MyEvent[] => {
    if (!isObj(v) || typeof v.id !== 'string' || typeof v.title !== 'string' || !v.title.trim() || !isTime(v.start)) return []
    const days = Array.isArray(v.days) ? [0, 1, 2, 3, 4, 5, 6].filter((d) => (v.days as unknown[]).includes(d)) : []
    if (!isDate(v.date) && !days.length) return []
    return [{ id: v.id.slice(0, 40), title: v.title.slice(0, 80), ...(isDate(v.date) ? { date: v.date } : { days }), start: v.start, ...(isTime(v.end) && v.end !== v.start ? { end: v.end } : {}), ...(typeof v.lead === 'number' && v.lead >= 0 && v.lead <= 1440 ? { lead: Math.round(v.lead) } : {}), ...(v.shop === true ? { shop: true } : {}) }]
  }).slice(-300)
}
export function cleanFile(raw: unknown): CalFile | undefined {
  if (!isObj(raw) || !isDate(raw.at) || !Array.isArray(raw.events)) return undefined
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0
  return { at: raw.at, events: raw.events.flatMap((v: unknown): FileEvent[] => (isObj(v) && typeof v.t === 'string' && ok(v.s) && ok(v.e) && v.e >= v.s ? [{ t: v.t.slice(0, 80), s: v.s, e: v.e, ...(v.day === true ? { day: true } : {}), ...(v.free === true ? { free: true } : {}) }] : [])).slice(0, MAX) }
}
