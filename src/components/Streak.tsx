import { activeDays, streakOf, streakText, streakTitle } from '../lib/streak'
import type { DayPlan } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { Why, cx } from './ui'

/** The streak in days, with this week as seven dots. Rest days never break it. */
export default function StreakRow({ days, today }: { days: DayPlan[]; today: string }) {
  const store = useStore(), s = streakOf(store, today), on = activeDays(store)
  return (
    <div data-help="streak" className="mt-5 rounded-2xl bg-surface2 p-3">
      <div className="flex items-center gap-3">
        <span className={cx('flex size-12 shrink-0 items-center justify-center rounded-2xl', s.today ? 'bg-accent text-accent-ink' : 'bg-surface text-accent')}><Icon name="flame" size={26} /></span>
        <div className="min-w-0 flex-1"><p className="text-lg font-extrabold leading-tight">{streakTitle(s.now)}{s.best > s.now && s.now > 0 && <span className="ml-2 text-sm font-semibold text-muted">best {s.best}</span>}</p>
          <p className="text-sm text-muted">{streakText(s)}</p></div>
      </div>
      <ul className="mt-3 grid grid-cols-7 gap-1" aria-label="This week">
        {days.map((d) => { const did = on.has(d.date), now = d.date === today; return (
          <li key={d.date} className="flex flex-col items-center gap-1 text-xs">
            <span aria-hidden className={cx('flex size-7 items-center justify-center rounded-full border-2', did ? 'border-accent bg-accent text-accent-ink' : now ? 'border-accent' : 'border-line')}>{did && <Icon name="check" size={14} strokeWidth={3} />}</span>
            <span aria-hidden className={now ? 'font-bold' : 'text-muted'}>{d.name.slice(0, 2)}</span>
            <span className="sr-only">{d.name}: {did ? 'done' : d.date > today ? 'still to come' : 'nothing logged'}</span>
          </li>) })}
      </ul>
      <Why>Only days you opened the app and logged something count: a workout, a meal, a shake, a weigh-in or the daily check. Something you fill in later for an earlier day counts for the day you typed it. Rest days never break your streak: it only starts over after 4 days in a row with nothing. Holidays you have off are not counted. A second workout on one day adds nothing, because muscle grows while you rest.</Why>
    </div>
  )
}
