import { Card, Button, LinkButton, Screen, SectionTitle, Why, cx } from '../components/ui'
import Sticker from '../components/Sticker'
import { tryOn, useFestive } from '../lib/festive'
import { NORMAL_OFF, SEASON_IDS, holiday, season, upcoming } from '../lib/holidays'
import { parseYmd, ymd } from '../lib/week'
import { useStore } from '../store'

/** Holiday looks for the whole app, and which holidays are off days. */
export default function Holidays() {
  const { look, setLook, planner, setPlanner } = useStore(), { now, trying } = useFestive()
  const off = planner.holidays?.off ?? NORMAL_OFF, today = ymd(new Date())
  const setOff = (ids: typeof off) => setPlanner((x) => ({ holidays: { ...x.holidays, off: ids } }))
  return (
    <Screen title="Holidays" kicker="Looks and off days" action={<LinkButton to="/plan" size="sm" icon="back">Plan</LinkButton>}>
      <div data-help="holidays-page" className="space-y-4">
        <Card>
          <label className="flex min-h-11 items-center justify-between gap-3 font-bold"><span>Season and holiday looks</span>
            <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={look.festive !== false} onChange={(e) => { tryOn(undefined); setLook({ festive: e.target.checked }) }} /></label>
          <p className="text-sm text-muted">The app gets new colors, a scene on top and something that falls, such as snow, for the first days of each season and around special holidays. Then it goes back to normal by itself. With an app color other than Default, your color stays and only the rest is added.</p>
          <p className="mt-3 text-sm font-semibold">Try one on</p>
          <div role="group" aria-label="Try a look" className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2">
            {SEASON_IDS.map((id) => (
              <button key={id} aria-pressed={now === id} onClick={() => tryOn(trying === id ? undefined : id)} className={cx('flex min-h-11 flex-col items-center gap-1 rounded-2xl border p-2 text-xs font-semibold transition active:scale-[.97]', now === id ? 'border-accent bg-accent/15' : 'border-line')}>
                <Sticker id={season(id).hang[0]} size={36} />{season(id).label}
              </button>
            ))}
          </div>
          {trying && <div role="status" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface2 p-3 text-sm"><span>You are trying on {season(trying).label}. Look around the app.</span><Button size="sm" onClick={() => tryOn(undefined)}>Back to today</Button></div>}
        </Card>
        <div>
          <SectionTitle>Which holidays are off days?</SectionTitle>
          <Card className="py-2!">
            <ul className="divide-y divide-line">
              {upcoming(today).map(({ id, date }) => (
                <li key={id}><label className="flex min-h-14 items-center gap-3 py-1">
                  <Sticker id={holiday(id).sticker} size={32} />
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{holiday(id).name}</span><span className="block text-sm text-muted">{date === today ? 'Today' : parseYmd(date).toLocaleDateString(undefined, { weekday: 'short', month: 'long', day: 'numeric' })}</span></span>
                  <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={off.includes(id)} onChange={(e) => setOff(e.target.checked ? [...off, id] : off.filter((x) => x !== id))} />
                </label></li>
              ))}
            </ul>
          </Card>
          <Why>On an off day nothing is planned and nothing counts as missed. The workout moves to a free day later that week when there is one. You can still train: say yes when we ask on the day, or pick the day in your Sunday check-in.</Why>
        </div>
      </div>
    </Screen>
  )
}
