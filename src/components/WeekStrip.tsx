import { dayTitle } from '../lib/plan'
import { holiday, holidayOn } from '../lib/holidays'
import type { DayPlan } from '../lib/week'
import Sticker from './Sticker'
import Icon from './Icon'
import { cx } from './ui'

/** What a day is, in words: the workout, cardio or a rest day. Never blank. */
export const dayWords = (d: DayPlan): string => (d.focus !== 'Rest' ? dayTitle(d) : d.cardio ? 'Cardio' : d.holiday ? 'Off day' : 'Rest day')

/** The whole week, Monday to Sunday, rest days included, all on screen at once. */
export default function WeekStrip({ days, selected, today, done, extra, onPick }: { days: DayPlan[]; selected?: string; today: string; done?: (d: DayPlan) => boolean; /** an extra workout for a goal */ extra?: (d: DayPlan) => boolean; onPick: (d: DayPlan) => void }) {
  return (
    <ol className="-mx-2 grid grid-cols-[repeat(auto-fit,minmax(2.05rem,1fr))] gap-1" aria-label="Week schedule">
      {days.map((d) => {
        const isToday = d.date === today, on = d.date === selected, lift = d.focus !== 'Rest', ok = !!done?.(d), party = holidayOn(d.date)
        return (
          <li key={d.date} className="min-w-0">
            <button onClick={() => onPick(d)} aria-pressed={on}
              className={cx('flex h-full min-h-[5.5rem] w-full flex-col items-center gap-1 rounded-2xl border px-0 py-2 text-xs transition active:scale-[.97]',
                on ? 'border-accent bg-accent/15' : 'border-line bg-surface2', isToday && !on && 'border-accent/50')}>
              <span className={cx('font-semibold', isToday ? 'text-accent' : 'text-muted')}>{d.name.slice(0, 3)}<span className="sr-only">{isToday ? ', today: ' : ': '}</span></span>
              {party && !ok ? <Sticker id={holiday(party).sticker} size={28} tilt={-6} /> : <span className={cx('flex size-7 shrink-0 items-center justify-center rounded-full', lift || ok ? 'bg-accent text-accent-ink' : d.cardio ? 'border border-accent text-accent' : 'text-muted')}>
                <Icon name={ok ? 'check' : lift ? 'workout' : d.cardio ? 'flame' : 'moon'} size={14} />
              </span>}
              <span className={cx('line-clamp-3 w-full text-center text-[0.625rem] min-[380px]:text-[0.6875rem] leading-tight [overflow-wrap:anywhere]', lift || ok ? 'font-semibold' : 'text-muted')}>{ok && !lift ? 'Workout' : /^\w+day workout( \d+)?$/.test(dayWords(d)) ? 'My own' : dayWords(d)}</span>
              {extra?.(d) && <span className="text-[0.625rem] font-semibold leading-tight text-accent">+ Extra</span>}
              {party && <span className="sr-only">, {holiday(party).name}</span>}
              {(ok || d.busy) && <span className="sr-only">{ok ? ', done' : ''}{d.busy ? ', sport logged' : ''}</span>}
            </button>
          </li>
        )
      })}
    </ol>
  )
}
