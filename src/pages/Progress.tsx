import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Fold, PartBar, Tiles, Empty} from '../components/Simple'
import { PROGRESS_PARTS, STEP, partIn } from '../lib/simple'
import { MaxButton, WeighButton } from '../components/QuickAdd'
import type { TypedMax } from '../lib/typedmax'
import BodyInput from '../components/BodyInput'
import { saveBackupFile } from '../lib/savebackup'
import { Medal, TrackBar, useBadges } from '../components/badges'
import { GoalsList } from '../components/Goals'
import ScaleTrend from '../components/ScaleTrend'
import SleepCard from '../components/SleepCard'
import MeasureHow from '../components/MeasureHow'
import TrendChart from '../components/TrendChart'
import WeightChart from '../components/WeightChart'
import Spans, { Line } from '../components/Spans'
import { bestSeries, lastSeries, weightSeries } from '../lib/spans'
import { resultLine, weekGain } from '../components/WeightCheck'
import { Badge, Button, Card, LinkButton, Screen, SectionTitle, Segmented, Why, inputCls } from '../components/ui'
import { getExercise } from '../data/exercises'
import { backupDue } from '../lib/backup'
import { greet } from '../lib/name'
import LevelOffer from '../components/LevelOffer'
import { chartKind, liftHistory, personalRecords, type Best } from '../lib/records'
import { shortDate } from '../lib/timeset'
import { planSince, sameWeightNews } from '../lib/weekcheck'
import { firstPath, liftPath, nextMark, paceOf, pathPoints, placeOn, type Path } from '../lib/path'
import { loadableFor } from '../lib/loading'
import { weekAvg, type Daily } from '../lib/trend'
import { undoChange } from '../lib/tuning'
import type { Profile, Units } from '../lib/types'
import { fmtMax, fmtWeight, kgToLb, showHeight, showWeight, heightUnit, weightUnit } from '../lib/units'
import { useCheck } from '../lib/useCheck'
import { addDays, parseYmd, ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function Progress() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Mine p={profile} /> : <Navigate to="/quiz" replace />
}

type Range = '7' | '30' | '90' | 'all'

function Mine({ p }: { p: Profile }) {
  const s = useStore(), { weights, waists, units, sessions, logs, tuning, prefs } = s
  const today = ymd(new Date())
  const { check } = useCheck(p, today)
  const [range, setRange] = useState<Range>('30')
  const days = Object.keys(weights).sort()
  const from = range === 'all' ? days[0] ?? today : ymd(addDays(parseYmd(today), -Number(range)))
  const lastDay = days[days.length - 1]
  const last = tuning.changes[tuning.changes.length - 1]
  const [note, setNote] = useState<string>()
  const undo = () => { const r = undoChange(tuning, today); if (r) { s.setTuning(r.tuning, r.profile); setNote('Your old plan is back.') } }
  const done = Object.values(sessions).filter((x) => x.finishedAt).length
  const badges = useBadges()
  const due = backupDue({ backupAt: s.backupAt, programStart: s.programStart, entries: done + days.length, today })
  const waistDays = Object.keys(waists).sort()
  const cm = (v: number) => (units === 'metric' ? v : v / 2.54)

  // where their weight is headed: only for adults who are gaining or losing on purpose
  const path = s.path?.goal === p.goal && paceOf(p) !== undefined ? s.path : firstPath({ p, weights, today, since: planSince({ programStart: s.programStart, tuning }) })
  const line = path && check.status !== 'maint' ? pathPoints(path, p, from, today, range === '7' ? 1 : range === '30' ? 6 : 12) : undefined

  const [params, setParams] = useSearchParams(), nav = useNavigate()
  const backupAsk = due && (
        <Card>
          <h2 className="font-bold">Time for a backup</h2>
          <p className="mt-1 text-sm text-muted">{s.backupAt ? `Your last one was ${shortDate(s.backupAt)}.` : 'You have not saved one yet.'} Everything is only on this phone.</p>
          <Button size="sm" icon="download" className="mt-3" onClick={() => { saveBackupFile(); setNote('Backup saved. Keep the file somewhere safe.') }}>Save a backup file</Button>
        </Card>
      )
  const weighCard = <>
      <Card tone="hero" help="progress">
        <label htmlFor="weight-today" className="block text-lg font-bold">Your weight today</label>
        <p className="mb-3 mt-1 text-sm text-muted">{lastDay && lastDay !== today ? `Last time: ${fmtWeight(weights[lastDay], units)} on ${shortDate(lastDay)}.` : 'Best in the morning, before you eat.'}</p>
        <BodyInput key={units} id="weight-today" name="Weight" kind="weight" units={units} value={weights[today]} hint={lastDay ? weights[lastDay] : p.weightKg} onSave={(v) => s.setWeight(today, v)} />
        {check.trend.now !== undefined && <p className="mt-1 font-semibold">{resultLine(check, units, weekGain(weights, today))}</p>}
        {check.offer && <p className="mt-2 text-sm">We have a suggestion for you: {check.offer.title.toLowerCase()}.</p>}
        <div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/checkin" size="sm" variant={check.offer ? 'primary' : 'secondary'}>Open the weekly check</LinkButton><WeighButton label="Add another day" /></div>
      </Card>
  </>
  const badgeCard = prefs.streaks !== false && (
        <Card>
          <h2 className="mb-3 font-bold">Your next badge</h2>
          <div className="space-y-5"><TrackBar track={badges.workouts} title={`${badges.total.toLocaleString()} ${badges.total === 1 ? 'workout' : 'workouts'} done`} />{badges.time && <TrackBar track={badges.time} title="Time with the app" />}</div>
          <LinkButton to="/history" size="sm" icon="list" className="mt-4">My workouts</LinkButton>
          {badges.list.length > 0 && <ul aria-label="Newest badges" className="mt-4 flex flex-wrap items-center gap-2">{[...badges.list].reverse().slice(0, 5).map((x) => <li key={x.id}><Medal badge={x} /><span className="sr-only">{x.name}</span></li>)}</ul>}
        </Card>
      )
  const myBadges = prefs.streaks !== false && <LinkButton to="/badges" size="sm" icon="trophy">My badges</LinkButton>
  const working = p.goal === 'same' && (
        <Card>
          <h2 className="font-bold">Is it working?</h2>
          <p className="mt-1 text-sm">{sameWeightNews(check)}</p>
          <Why>On this plan your weight stays about the same, so the scale cannot show new muscle. A steady or smaller waist while your lifts go up can.</Why>
        </Card>
      )
  const trend = <>
      <Card>
        <h2 className="mb-3 font-bold">Weight trend</h2>
        {STEP.spans ? <Spans series={weightSeries(weights)} today={today} name="Weight" unit={weightUnit(units)} round={(g) => showWeight(g, units)}>{(x) => {
          const end = x.to < today ? x.to : today, ahead = path && check.status !== 'maint' && x.to >= path.date ? pathPoints(path, p, x.from, today, x.span === 'total' ? 6 : 53).filter((d) => x.span === 'total' || d.date <= x.to) : []
          return <WeightChart weights={weights} from={x.from} to={end} period={x} aim={check.status === 'maint' || check.status === 'young' ? undefined : check.aim} path={ahead.length ? ahead : undefined} units={units} height={220} />
        }}</Spans> : <>
        <Segmented label="Time shown" value={range} onChange={setRange} options={[{ v: '7', label: '1 week' }, { v: '30', label: '30 days' }, { v: '90', label: '90 days' }, { v: 'all', label: 'All' }]} />
        <div className="mt-3"><WeightChart weights={weights} from={from} to={today} aim={check.status === 'maint' || check.status === 'young' ? undefined : check.aim} path={line} units={units} height={220} /></div></>}
        {path && line && <PathLine p={p} path={path} weights={weights} today={today} units={units} offer={!!check.offer} good={check.status === 'ok'} />}
        <Why>The line is the average of your last 7 days. Single days go up and down with water, salt and food, so the line is what counts.{check.status === 'maint' || check.status === 'young' ? '' : line ? ' The dashed path climbs at the safe pace of your plan. When you are ahead, it moves up with you.' : ' The shaded area is where your plan aims, starting from the first day shown.'}</Why>
      </Card>
  </>
  const changes = tuning.changes.length > 0 && (
        <Card>
          <h2 className="font-bold">Changes to your plan</h2>
          <ul className="mt-2 divide-y divide-line text-sm">{[...tuning.changes].reverse().slice(0, 5).map((c, k) => <li key={`${c.date}${k}`} className="flex justify-between gap-3 py-2"><span className="min-w-0">{c.title}</span><span className="shrink-0 text-muted">{shortDate(c.date)}</span></li>)}</ul>
          {last && <Button size="sm" variant="secondary" icon="undo" className="mt-2" onClick={undo}>Bring my old plan back</Button>}
          <p className="mt-2 text-xs text-muted">This undoes the newest change.</p>
        </Card>
      )
  const waist = (p.age >= 18 || waistDays.length > 0) && (
        <Card>
          <label htmlFor="waist-today" className="block font-bold">Waist, once a month</label>
          <p className="mb-3 mt-1 text-sm text-muted">{waistDays.length ? `Last time: ${showHeight(waists[waistDays[waistDays.length - 1]], units)} ${heightUnit(units)} on ${shortDate(waistDays[waistDays.length - 1])}.` : 'Measure around your belly button, relaxed. It helps tell muscle from fat.'}</p>
          <MeasureHow spot="waist" />
          <BodyInput key={units} id="waist-today" name="Waist" kind="waist" units={units} value={waists[today]} hint={waistDays.length ? waists[waistDays[waistDays.length - 1]] : undefined} onSave={(v) => s.setWaist(today, v)} />
          {STEP.spans && waistDays.length >= 2 && <div className="mt-4"><Spans series={lastSeries(waists)} today={today} name="Waist" unit={heightUnit(units)} round={(g) => Math.round(cm(g) * 10) / 10}>{(x) => <Line days={waistDays} val={(d) => cm(waists[d])} period={x} today={today} unit={heightUnit(units)} name="Waist" />}</Spans></div>}
          {!STEP.spans && waistDays.length >= 2 && <TrendChart points={waistDays.map((d) => ({ t: parseYmd(d).getTime(), date: d, line: cm(waists[d]) }))} unit={heightUnit(units)} lineName="Waist" height={160} label="Waist over time" />}
        </Card>
      )

  if (STEP.parts) {
    const now = partIn(PROGRESS_PARTS, params.get('part')) ?? 'weight'
    return (
      <Screen title="Progress" kicker={greet(p.name)} action={myBadges}>
        <PartBar parts={PROGRESS_PARTS} now={now} onPick={(id) => { setParams(id === 'weight' ? {} : { part: id }, { replace: true }); window.scrollTo(0, 0) }} />
        {note && <p role="status" className="text-sm font-semibold text-accent">{note}</p>}
        {now === 'weight' && <>{weighCard}{trend}<ScaleTrend p={p} />{working}{tuning.changes.length > 0 && <Fold title="Changes to your plan" icon="undo">{changes}</Fold>}{due && <Fold title="Time for a backup" note="Everything is only on this phone" icon="download">{backupAsk}</Fold>}</>}
        {now === 'strength' && <>
          <Tiles parts={[{ id: '/maxes', label: 'Maxes', note: 'Your heaviest single', icon: 'trophy' }, { id: '/results', label: 'Sport tests', note: 'Like a 40-yard dash', icon: 'clock' }, { id: '/history', label: 'My workouts', note: 'See or change them', icon: 'list' }, { id: '/form', label: 'Form check', note: 'Film a few reps', icon: 'play' }]} onPick={(to) => { void nav(to) }} />
          <LevelOffer p={p} />
          <Strength sessions={sessions} logs={logs} typed={s.typedMax} units={units} />
        </>}
        {now === 'goals' && <><GoalsList />{badgeCard || <Card><p className="text-sm">Badges are switched off. You can turn them on under Settings, Look.</p></Card>}</>}
        {now === 'body' && <><LinkButton to="/body" block icon="user">{p.age >= 18 ? 'Measurements and photos' : 'Measurements'}</LinkButton>{prefs.dayCheck !== false && <SleepCard p={p} />}{waist}</>}
      </Screen>
    )
  }
  return (
    <Screen title="Progress" kicker={greet(p.name)} action={myBadges}>
      {backupAsk}
      {note && <p role="status" className="text-sm font-semibold text-accent">{note}</p>}

      {weighCard}
      {badgeCard}
      <GoalsList />
      {working}
      {trend}
      <ScaleTrend p={p} />
      {changes}
      <LevelOffer p={p} />

      {prefs.dayCheck !== false && <SleepCard p={p} />}

      <Strength sessions={sessions} logs={logs} typed={s.typedMax} units={units} />

      {waist}
      <LinkButton to="/results" block>Sport tests, like a 40-yard dash</LinkButton>
      <LinkButton to="/body" block>{p.age >= 18 ? 'Measurements and photos' : 'Measurements'}</LinkButton>

      {!due && (
        <Card>
          <h2 className="font-bold">Backup</h2>
          <p className="mt-1 text-sm text-muted">{s.backupAt ? `Last saved ${shortDate(s.backupAt)}.` : 'Your progress is only on this phone.'}</p>
          <Button size="sm" variant="secondary" icon="download" className="mt-3" onClick={() => { saveBackupFile(); setNote('Backup saved. Keep the file somewhere safe.') }}>Save a backup file</Button>
        </Card>
      )}
    </Screen>
  )
}

const bestText = (exId: string, b: Best, units: Units) => {
  const kind = chartKind(exId, [b])
  return kind === 'max' || kind === 'kg' ? `${fmtWeight(b.kg, units)} × ${b.reps}` : `${b.reps} ${kind === 'sec' ? 'sec' : 'reps'}${b.kg > 0 ? ` with ${fmtWeight(b.kg, units)}` : ''}`
}

const PLACE = {
  ahead: 'You are ahead of your path. Great work. Your path moves up with you.',
  on: 'You are right on your path. Keep going.',
}
/** Ahead, on or behind, and the next round number at the pace of the plan. */
function PathLine({ p, path, weights, today, units, offer, good }: { p: Profile; path: Path; weights: Daily; today: string; units: Units; offer: boolean; good: boolean }) {
  const place = placeOn(path, p, weights, today), now = weekAvg(weights, today)?.kg
  if (!place || now === undefined) return <p className="mt-3 text-sm">Weigh in this week to see where you are on your path.</p>
  const mark = nextMark(p, now, today, units === 'metric' ? 2 : 5 / 2.2046226)
  const behind = offer ? 'Your path is a little ahead of you. The weekly check has a suggestion to get you back on it.' : good ? 'Your path is a little ahead of you, and you are moving at a good pace. Keep going.' : 'Your path is a little ahead of you. Eat to your plan this week, and we look at it together on Sunday.'
  return (
    <div className="mt-3 rounded-2xl bg-surface2 p-3" role="note">
      <p className="font-semibold">{place === 'behind' ? behind : PLACE[place]}</p>
      {mark && <p className="mt-1 text-sm">Next up: <b>{fmtWeight(mark.kg, units)}</b> around <b>{shortDate(mark.date)}</b>, at the pace of your plan.</p>}
    </div>
  )
}

/** The next heavier weights of a lift, and the earliest day for each. */
function LiftPath({ exId, units }: { exId: string; units: Units }) {
  const { profile, progress, pushes, sessions } = useStore(), today = ymd(new Date())
  const target = progress[exId]
  const past = Object.values(sessions).filter((x) => x.started !== false && x.exercises.some((e) => e.exId === exId && e.sets.length > 0)).sort((a, b) => (a.date < b.date ? 1 : -1))
  const log = past[0]?.exercises.find((e) => e.exId === exId)
  if (!target || !log || target.kg <= 0) return null
  const ex = getExercise(exId), from = ymd(addDays(parseYmd(today), -21))
  const steps = liftPath({
    target, range: log.range, region: ex.region, today, last: pushes[exId]?.last, rating: log.rating, perWeek: past.filter((x) => x.date > from).length / 3,
    loadable: loadableFor(ex.equipment, { units, platesKg: profile.platesKg ?? [], dumbbellsKg: profile.dumbbellsKg ?? [], kettlebellsKg: profile.kettlebellsKg ?? [] }),
  }).slice(0, 3)
  if (!steps.length) return null
  return (
    <div className="mt-3 rounded-2xl bg-surface2 p-3">
      <p className="font-semibold">Where this is headed</p>
      <ol className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(4.9rem,1fr))] gap-2 text-center">
        <li><b className="block text-lg tabular-nums">{fmtWeight(target.kg, units)}</b><span className="text-xs text-muted">now</span></li>
        {steps.map((x) => <li key={x.date}><b className="block text-lg tabular-nums text-accent">{fmtWeight(x.kg, units)}</b><span className="text-xs text-muted">{shortDate(x.date)}</span></li>)}
      </ol>
      <Why>These are the earliest days, when every set goes well: one more rep at a time, then the next weight you can load, at most one step in 2 weeks. It is a guess, and it changes with you. A heavier weight is always your choice.</Why>
    </div>
  )
}

function Strength({ sessions, logs, typed, units }: { typed: TypedMax[]; sessions: Parameters<typeof liftHistory>[0]; logs: Parameters<typeof liftHistory>[1]; units: Units }) {
  const history = useMemo(() => liftHistory(sessions, logs, typed), [sessions, logs, typed])
  const records = useMemo(() => personalRecords(history), [history])
  const [pick, setPick] = useState<string>()
  const [all, setAll] = useState(false)
  if (STEP.parts && !records.length) return <Empty icon="workout" text="Your records show up here after your first workout."><LinkButton to="/workout" variant="primary">Go to my workout</LinkButton></Empty>
  if (!records.length) return <Card><h2 className="font-bold">Your lifts</h2><p className="mt-1 text-sm text-muted">Your records and strength charts show up here after your first workout.</p><div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/workout" size="sm">Go to my workout</LinkButton><MaxButton /></div></Card>
  const loaded = records.find((r) => getExercise(r.exId).big && r.best.max > 0 && history[r.exId].length > 1)
  const id = pick && history[pick] ? pick : loaded?.exId ?? records[0].exId
  const list = history[id], kind = chartKind(id, list)
  const show = (kg: number) => (units === 'metric' ? kg : kgToLb(kg))
  const val = (b: Best) => (kind === 'max' || kind === 'kg' ? show(kind === 'max' ? b.max : b.kg) : b.reps)
  const points = list.filter((b) => kind !== 'max' || b.max > 0).map((b) => ({ t: parseYmd(b.date).getTime(), date: b.date, line: val(b) }))
  const best = records.find((r) => r.exId === id)!.best
  const name = kind === 'max' ? 'Max' : kind === 'kg' ? 'Heaviest set' : kind === 'sec' ? 'Best hold' : 'Best set'
  return (
    <>
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Strength</h2><MaxButton /></div>
        <select aria-label="Exercise" className={inputCls} value={id} onChange={(e) => setPick(e.target.value)}>{records.map((r) => <option key={r.exId} value={r.exId}>{getExercise(r.exId).name}</option>)}</select>
        <p className="mt-3 text-sm">Best: <b>{bestText(id, best, units)}</b> on {shortDate(best.date)}{kind === 'max' ? `. Max about ${fmtMax(Math.max(...list.map((b) => b.max)), units)}.` : '.'}</p>
        {STEP.spans ? <div className="mt-3"><Spans key={id} series={bestSeries(list, val)} today={ymd(new Date())} name={name} unit={kind === 'max' || kind === 'kg' ? weightUnit(units) : kind} round={(g) => (kind === 'max' ? Math.round(g) : Math.round(g * 10) / 10)}>{(x) => <Line days={points.map((d) => d.date)} val={(d) => points.find((o) => o.date === d)!.line} period={x} today={ymd(new Date())} unit={kind === 'max' || kind === 'kg' ? weightUnit(units) : kind} name={name} />}</Spans></div>
          : points.length > 1 ? <div className="mt-2"><TrendChart points={points} unit={kind === 'max' || kind === 'kg' ? weightUnit(units) : kind} lineName={name} height={190} label={`${name} for ${getExercise(id).name}, ${points.length} workouts`} /></div>
          : <p className="mt-2 text-sm text-muted">Do this one again and a chart appears here.</p>}
        <LiftPath exId={id} units={units} />
        {kind === 'max' && <Why>The most you could probably lift once, worked out from your best set of the day. A set of one rep is your real max.</Why>}
      </Card>
      <div>
        <SectionTitle>Personal records</SectionTitle>
        <Card className="py-2!">
          <ul className="divide-y divide-line">{records.slice(0, all ? 200 : 6).map((r) => (
            <li key={r.exId}><button onClick={() => { setPick(r.exId) }} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
              <span className="min-w-0 flex-1"><span className="block font-semibold">{getExercise(r.exId).name}</span><span className="block text-sm text-muted">{shortDate(r.best.date)} · done {r.times} {r.times === 1 ? 'time' : 'times'}</span></span>
              <Badge tone="accent">{bestText(r.exId, r.best, units)}</Badge>
            </button></li>))}</ul>
          {records.length > 6 && <Button variant="ghost" block size="sm" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${records.length}`}</Button>}
        </Card>
      </div>
    </>
  )
}
