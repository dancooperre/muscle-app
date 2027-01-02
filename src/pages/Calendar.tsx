import { useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { GoogleConnect } from '../components/AutoCalendar'
import DayBanner from '../components/DayBanner'
import { EventForm, ImportCalendar, spanText } from '../components/MyCalendar'
import Icon from '../components/Icon'
import LinkCalendar from '../components/LinkCalendar'
import Sticker from '../components/Sticker'
import { Button, Card, Chip, IconButton, LinkButton, Screen, SectionTitle, cx } from '../components/ui'
import { GROUPS } from '../data/moredays'
import { TABS } from '../data/tabs'
import { GROUP_IDS, daysAt } from '../lib/alldays'
import { useGoals } from '../components/Goals'
import { boostOn } from '../lib/goalhelp'
import { goalName } from '../lib/mygoals'
import { mealPlan, toBuy } from '../lib/calextras'
import { timeText } from '../lib/freetime'
import { trainedDays } from '../lib/history'
import { eventsOn, type MyEvent } from '../lib/mycal'
import { dayTitle } from '../lib/plan'
import { nextDays, startOf } from '../lib/reminders'
import type { Profile } from '../lib/types'
import { useSchedule } from '../lib/useSchedule'
import { addDays, parseYmd, weekStart, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Calendar() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Month p={profile} /> : <Navigate to="/quiz" replace />
}

/** Their events, workouts, meals, shopping and every holiday in one place. Their other calendars never change. */
function Month({ p }: { p: Profile }) {
  const s = useStore(), { planner, setPlanner, food } = s, { days, input, full } = useSchedule(p), { list: goals, today } = useGoals()
  const [sel, setSel] = useState(today), [form, setForm] = useState<{ edit?: MyEvent; shop?: boolean }>()
  const [first, setFirst] = useState(() => ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 1)))
  const from = (useLocation().state as { from?: string } | null)?.from, back = TABS.find((t) => t.to === from) ?? TABS[0] // the tab they came from
  const hide = planner.hideDays ?? [], m = parseYmd(first), start = weekStart(m)
  const cells = nextDays(ymd(start), Math.ceil((Math.round((new Date(m.getFullYear(), m.getMonth() + 1, 1).getTime() - start.getTime()) / 864e5)) / 7) * 7)
  const did = useMemo(() => trainedDays(s), [s]), plan = Object.fromEntries(days.map((d) => [d.date, d]))
  const all = eventsOn(planner, cells), on = (date: string) => { const a = parseYmd(date).getTime(), b = addDays(parseYmd(date), 1).getTime(); return all.filter((e) => e.start < b && (e.end > a || e.start >= a)) }
  const go = (n: number) => { const d = new Date(m.getFullYear(), m.getMonth() + n, 1), same = d.getFullYear() === new Date().getFullYear() && d.getMonth() === new Date().getMonth(); setFirst(ymd(d)); setSel(same ? today : ymd(d)) }
  const parties = daysAt(sel, hide), w = plan[sel], lifts = w && w.focus !== 'Rest', trained = did.has(sel), mine = on(sel), boost = sel >= today ? boostOn(planner, goals, sel) : undefined, buy = toBuy(food), eat = sel >= today && !!w ? mealPlan(p, planner, food, sel) : undefined
  const words = (date: string) => { const d = plan[date], h = daysAt(date, hide), n = on(date).length; return [date === today ? 'today' : '', did.has(date) ? 'trained' : d && d.focus !== 'Rest' && date >= today ? 'workout' : '', n ? `${n} ${n === 1 ? 'event' : 'events'}` : '', ...h.map((x) => x.name)].filter(Boolean).join(', ') }
  return (
    <Screen title="My calendar" kicker="Your life and your plan" action={<LinkButton to={back.to} size="sm" icon="back">{back.label}</LinkButton>}>
      <div data-help="calendar" className="space-y-4">
        <Card>
          <div className="flex items-center justify-between">
            <IconButton icon="back" label="Month before" onClick={() => go(-1)} />
            <h2 className="text-lg font-extrabold" aria-live="polite">{m.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
            <IconButton icon="chevron" label="Next month" onClick={() => go(1)} />
          </div>
          <div aria-hidden className="mt-2 grid grid-cols-7 text-center text-xs font-semibold text-muted">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
          <ol className="-mx-2 mt-1 grid grid-cols-7 gap-0.5">
            {cells.map((date) => {
              const h = daysAt(date, hide)[0], d = plan[date], out = date.slice(0, 7) !== first.slice(0, 7), n = on(date).filter((e) => !e.day).length
              return (
                <li key={date}><button aria-pressed={sel === date} aria-label={`${parseYmd(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}${words(date) ? `: ${words(date)}` : ''}`} onClick={() => setSel(date)}
                  className={cx('flex h-15 w-full flex-col items-center gap-0.5 rounded-xl border pt-1 text-sm transition active:scale-95', sel === date ? 'border-accent bg-accent/15' : 'border-transparent', date === today && 'font-extrabold text-accent', out && 'text-muted')}>
                  {parseYmd(date).getDate()}
                  {h ? <Sticker id={h.sticker} size={h.big ? 22 : 17} /> : <span className="h-[1.0625rem]" />}
                  <span className="flex h-1.5 gap-0.5">{(did.has(date) || (date >= today && d && d.focus !== 'Rest')) && <span className="size-1.5 rounded-full bg-accent" />}{n > 0 && <span className="size-1.5 rounded-full bg-muted" />}{n > 2 && <span className="size-1.5 rounded-full bg-muted" />}</span>
                </button></li>
              )
            })}
          </ol>
          <p className="mt-2 flex flex-wrap gap-x-4 text-xs text-muted"><span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-accent" />Workout</span><span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-muted" />Your events</span></p>
        </Card>

        <div aria-live="polite" className="space-y-3">
          <SectionTitle>{sel === today ? 'Today' : parseYmd(sel).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</SectionTitle>
          {parties.map((h) => <DayBanner key={h.id} day={h} />)}
          <Card className="py-1!">
            <ul className="divide-y divide-line">
              {mine.map((e, i) => (
                <li key={i} className="flex min-h-14 items-center gap-3 py-2"><Icon name="calendar" size={18} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 break-words"><b>{e.title}</b><span className="block text-sm text-muted">{spanText(e)}</span>{e.shop && buy.length > 0 && <span className="block text-sm text-muted">To buy: {buy.map((x) => x.name).join(', ')}</span>}</span>
                  {e.id && <button className="flex size-11 items-center justify-center text-muted" aria-label={`Change ${e.title}`} onClick={() => setForm({ edit: planner.mine!.find((x) => x.id === e.id) })}><Icon name="edit" size={18} /></button>}</li>
              ))}
              {(trained || lifts) && <li className="flex min-h-14 items-center gap-3 py-2"><Icon name={trained ? 'check' : 'workout'} size={18} className="shrink-0 text-accent" /><span className="min-w-0 flex-1"><b>{trained ? 'You trained' : w.label ?? dayTitle(w)}</b>{!trained && sel >= today && <span className="block text-sm text-muted">{timeText(startOf(sel, input.slots, input.start))}, {input.slots[sel]?.mins ?? full} min</span>}</span>{!trained && sel === today && <LinkButton to="/workout" size="sm">Start</LinkButton>}</li>}
              {w && !lifts && !trained && <li className="flex min-h-14 items-center gap-3 py-2"><Icon name="moon" size={18} className="shrink-0 text-muted" /><b>Rest day</b></li>}
              {boost && <li className="flex min-h-14 items-center gap-3 py-2"><Icon name="target" size={18} className="shrink-0 text-accent" /><span className="min-w-0 flex-1 break-words"><b>Extra for your goal</b><span className="block text-sm text-muted">{goalName(boost, s.units)}</span></span></li>}
              {eat && eat.meals.length + eat.planned.length > 0 && <li className="flex min-h-14 items-center gap-3 py-2"><Icon name="eat" size={18} className="shrink-0 text-accent" /><span className="min-w-0 flex-1"><b>{eat.planned.length ? eat.planned.join(', ') : 'Your meals'}</b><span className="block text-sm text-muted">{eat.meals.map((x) => `${x.name} ${timeText(x.at)}`).join(', ')}</span></span></li>}
              {sel === today && buy.length > 0 && !mine.some((e) => e.shop) && <li className="flex min-h-14 items-center gap-3 py-2"><Icon name="list" size={18} className="shrink-0 text-accent" /><span className="min-w-0 flex-1"><b>Shopping list</b><span className="block text-sm text-muted">{buy.length} {buy.length === 1 ? 'thing' : 'things'} to buy</span></span><LinkButton to="/shopping" size="sm">Open</LinkButton></li>}
              {!mine.length && !trained && !w && <li className="flex min-h-14 items-center text-sm text-muted">Nothing here yet. Workouts show for this week and the next two.</li>}
            </ul>
          </Card>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
            <Button icon="plus" onClick={() => setForm({})}>Add an event</Button>
            <Button variant="secondary" icon="list" onClick={() => setForm({ shop: true })}>Plan shopping</Button>
          </div>
        </div>

        <GoogleConnect p={p} />
        <LinkCalendar />
        <ImportCalendar />

        <Card>
          <h2 className="font-bold">Holidays to show</h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Holidays to show">
            {GROUP_IDS.map((g) => <Chip key={g} on={!hide.includes(g)} onClick={() => setPlanner({ hideDays: hide.includes(g) ? hide.filter((x) => x !== g) : [...hide, g] })}>{GROUPS[g]}</Chip>)}
          </div>
          <LinkButton to="/holidays" size="sm" variant="ghost" className="mt-2">Looks and off days</LinkButton>
        </Card>

        <Card>
          <h2 className="font-bold">On your home screen</h2>
          <p className="mt-1 text-sm text-muted">Your phone's calendar widget can show your Muscle calendar next to your own.</p>
          <LinkButton to="/home-screen" size="sm" className="mt-3">Show me how</LinkButton>
        </Card>
      </div>
      {form && <EventForm key={form.edit?.id ?? 'new'} date={sel} {...form} onClose={() => setForm(undefined)} />}
    </Screen>
  )
}
