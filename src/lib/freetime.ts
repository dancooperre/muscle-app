import { parseYmd } from './week'

/** Busy times and free gaps, in milliseconds. */
export interface Span { start: number; end: number }
/** When a workout starts that day, and for how long. `mins` is only there when it is shorter than normal. */
export interface DaySlot { start: string; mins?: number; /** the event we made in their Google Calendar */ eventId?: string; /** what we last saved there, see eventKey */ synced?: string; /** the time is their usual one, so it follows when that changes */ usual?: true }

const MIN = 60_000
export const isTime = (t: unknown): t is string => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
export const mins = (t: string): number => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
export const clock = (m: number): string => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
/** That time on that day, on this phone's clock. */
export const atTime = (date: string, t: string): number => { const d = parseYmd(date), m = mins(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(m / 60), m % 60).getTime() }
export const timeText = (t: string): string => { const m = mins(t), h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }

/** The gaps between busy times. */
export function freeSpans(busy: Span[], from: number, to: number): Span[] {
  const out: Span[] = []
  let at = from
  for (const b of [...busy].sort((a, c) => a.start - c.start)) {
    if (b.end <= at) continue
    if (b.start >= to) break
    if (b.start > at) out.push({ start: at, end: b.start })
    at = Math.max(at, b.end)
  }
  if (at < to) out.push({ start: at, end: to })
  return out
}
/** The longest version of the workout that fits: all of it, 45 minutes or 30 minutes. */
export function fitLength(gap: number, full: number): number | undefined {
  return [full, 45, 30].filter((n) => n <= full).find((n) => n <= gap)
}

export interface SlotAsk { date: string; busy: Span[]; wake: string; sleep: string; prefer: string; full: number; now: number }
/** The best time to train that day: the longest workout that fits, as close as possible to their usual time. */
export function findSlot(a: SlotAsk): DaySlot | undefined {
  const step = 5 * MIN
  const wake = atTime(a.date, a.wake), bed = atTime(a.date, a.sleep) + (mins(a.sleep) <= mins(a.wake) ? 1440 * MIN : 0)
  const from = Math.ceil(Math.max(wake, a.now) / step) * step
  if (from >= bed) return undefined
  const want = atTime(a.date, a.prefer)
  const best = freeSpans(a.busy, from, bed).flatMap((g) => {
    const start = Math.ceil(g.start / step) * step, len = fitLength((g.end - start) / MIN, a.full)
    return len ? [{ len, start: Math.min(Math.max(want, start), Math.floor((g.end - len * MIN) / step) * step) }] : []
  }).filter((x) => new Date(x.start).getDate() === parseYmd(a.date).getDate()).sort((x, y) => y.len - x.len || Math.abs(x.start - want) - Math.abs(y.start - want))[0]
  if (!best) return undefined
  const d = new Date(best.start)
  return { start: clock(d.getHours() * 60 + d.getMinutes()), ...(best.len < a.full ? { mins: best.len } : {}) }
}
export const slotSpan = (date: string, s: DaySlot, full: number): Span => { const start = atTime(date, s.start); return { start, end: start + (s.mins ?? full) * MIN } }
export const clashes = (x: Span, busy: Span[]): boolean => busy.some((b) => b.start < x.end && b.end > x.start)

/** A time for every workout of the week. Days without a gap are listed, so the screen can say so. */
export function proposeWeek(dates: string[], a: Omit<SlotAsk, 'date'>): { slots: Record<string, DaySlot>; full: string[] } {
  const slots: Record<string, DaySlot> = {}, full: string[] = []
  for (const date of dates) { const s = findSlot({ ...a, date }); if (s) slots[date] = s; else full.push(date) }
  return { slots, full }
}
