import { DAY_NAMES, dayTitle } from '../lib/plan'
import { blockedFrom, planWeek, previewRest, type WeekInput } from '../lib/week'
import type { RestChoice, ShortMode } from '../lib/restdays'
import { holiday, holidayOn } from '../lib/holidays'
import Sticker from './Sticker'
import { Card, Chip, Why } from './ui'
import DayChips, { ALL_DAYS } from './DayChips'

export interface DaysPick { available: number[]; mode: ShortMode; usual: boolean }
export const startPick = (rest: RestChoice | undefined, usual: number[] | undefined): DaysPick => ({
  available: rest ? ALL_DAYS.filter((d) => !rest.blocked.includes(d)) : usual?.length ? usual : ALL_DAYS, mode: rest?.mode ?? 'fit', usual: false,
})

/** The rest days to save for the week: where every workout landed, so nothing shifts later. */
export function restFrom(input: Omit<WeekInput, 'rest'>, pick: DaysPick, from = 0, current?: RestChoice): RestChoice {
  const blocked = blockedFrom(pick.available)
  const p = previewRest(input, blocked, pick.mode, from, current)
  return { blocked, mode: pick.mode, slots: p.slots, n: p.n }
}

/** "What days are you available this week to work out?" with the new week shown before anything is saved. */
export default function RestDaysPicker({ input, pick, onPick, usual, when, from = 0, current, parties = [] }: {
  input: Omit<WeekInput, 'rest'>; pick: DaysPick; onPick: (p: DaysPick) => void; usual: number[]; when: string; from?: number; current?: RestChoice; /** holidays of this week, off unless they tap them */ parties?: number[]
}) {
  const p = previewRest(input, blockedFrom(pick.available), pick.mode, from, current)
  const rest = restFrom(input, pick, from, current)
  const week = planWeek({ ...input, rest })
  const same = pick.available.length === usual.length && usual.every((d) => pick.available.includes(d))
  const open = p.open
  const left = p.n - p.slots.filter((s) => s.day < from).flatMap((s) => s.src).length
  const resting = week.days.filter((d) => d.focus === 'Rest').length
  return (
    <>
      <Card help="days">
        <h2 className="text-lg font-bold leading-snug">What days are you available this week to work out?</h2>
        <p className="mb-3 mt-1 text-sm text-muted">{when}. Tap a day to change it.</p>
        <DayChips label="Days you are available" value={pick.available} locked={ALL_DAYS.filter((d) => d < from)} onChange={(available) => onPick({ ...pick, available })} />
        {parties.map((d) => { const id = holidayOn(week.days[d].date); return id && <p key={d} className="mt-3 flex items-center gap-2 text-sm"><Sticker id={holiday(id).sticker} size={26} /><span><b>{DAY_NAMES[d]} is {holiday(id).name}.</b> {pick.available.includes(d) ? 'You are training that day.' : 'It is an off day. Tap the day if you want to train.'}</span></p> })}
        <div className="mt-3"><Chip on={same} onClick={() => onPick({ ...pick, available: usual, usual: false })}>Same as usual</Chip></div>
        {pick.available.length === 0 && <p role="alert" className="mt-3 text-sm font-semibold text-danger">Pick at least one day.</p>}
        {p.short > 0 && pick.available.length > 0 && open > 0 && (
          <div className="mt-4" role="group" aria-label="Fewer days than workouts">
            <p className="font-semibold">You have {left} workouts and {open} {open === 1 ? 'day' : 'days'}.</p>
            <div className="mt-2 grid gap-2">
              <Chip on={pick.mode === 'fit'} className="py-3 text-left" onClick={() => onPick({ ...pick, mode: 'fit' })}>Fit your week into {open} {open === 1 ? 'workout' : 'workouts'}<span className="block text-xs font-normal text-muted">Keeps the big lifts from every workout</span></Chip>
              <Chip on={pick.mode === 'first'} className="py-3 text-left" onClick={() => onPick({ ...pick, mode: 'first' })}>Just do the first {open}<span className="block text-xs font-normal text-muted">The others do not count as missed</span></Chip>
            </div>
          </div>
        )}
        {!same && pick.available.length > 0 && (
          <label className="mt-3 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-6 accent-[var(--color-accent)]" checked={pick.usual} onChange={(e) => onPick({ ...pick, usual: e.target.checked })} />Make these my usual days</label>
        )}
      </Card>
      {pick.available.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold leading-snug">Your new week</h2>
          <ul className="mt-2 divide-y divide-line">
            {week.days.map((d) => (
              <li key={d.name} className="flex min-h-11 items-center justify-between gap-3">
                <span className="font-medium">{d.name}</span>
                <span className="text-right">
                  <span className={d.focus === 'Rest' && !d.cardio ? 'text-muted' : 'font-semibold text-accent'}>{d.focus === 'Rest' && d.cardio ? 'Cardio' : dayTitle(d)}</span>
                  {d.movedFrom !== undefined && <span className="block text-xs text-muted">moved from {DAY_NAMES[d.movedFrom]}</span>}
                </span>
              </li>
            ))}
          </ul>
          {p.clash && <p className="mt-2 text-sm font-semibold">Some of the same muscles are trained two days in a row. These days leave no way around it.</p>}
          {resting === 0 && <p className="mt-2 text-sm font-semibold">There is no full rest day here. Muscles grow while you rest, so try to keep at least one. It is up to you.</p>}
          <Why>Workouts go only on days you are available, stay as close to your usual days as they can, and keep the same muscles apart. Muscles need a day or two between hard sessions.</Why>
        </Card>
      )}
    </>
  )
}
