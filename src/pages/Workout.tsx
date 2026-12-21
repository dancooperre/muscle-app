import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { Card, Page, Why, btnGhost, btnPrimary } from '../components/ui'
import ExerciseCard from '../components/ExerciseCard'
import RestTimer from '../components/RestTimer'
import { movesForWeek, planWeek, weekKey, ymd, type DayPlan } from '../lib/week'
import { generateSession, isDeloadWeek, nextSwap, plan, programWeek, shrinkSets, type GenProfile } from '../lib/program'
import { finishSession, logSet, rateExercise, sessionProgress, startSession, swapExercise, undoSet } from '../lib/session'
import { loadableFor, type Loadout } from '../lib/loading'
import type { Focus } from '../lib/plan'
import { getExercise } from '../data/exercises'
import { greet } from '../lib/name'

export default function Workout() {
  const s = useStore()
  const { profile, units, sessions, progress, swaps, moves, weeks, logs, putSession, updateSession, setProgress, setSwap, moveWorkout, undoMove, ensureStart } = s
  const today = useMemo(() => new Date(), [])
  const todayStr = ymd(today)
  const key = weekKey(today)
  useEffect(() => { ensureStart(key) }, [ensureStart, key])
  const [picked, setPicked] = useState<string | undefined>()
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  const p = profile

  const start = s.programStart ?? key
  const weekNo = programWeek(start, key)
  const deload = isDeloadWeek(weekNo)
  const wk = planWeek({ profile: p, key, baseKcal: 0, baseProtein: 0, sportsDays: weeks[key]?.sportsDays, logs, deload, moves: movesForWeek(moves, key) })
  const lifting = wk.days.filter((d) => d.focus !== 'Rest')

  if (lifting.length === 0) {
    return (
      <Page title="Workout" kicker={greet(p.name)}>
        <Card><p className="font-semibold">No lifting planned</p><p className="mt-1 text-sm text-muted">Your plan is sports only. Change it in Settings, then Edit quiz answers.</p></Card>
      </Page>
    )
  }
  const upcoming = lifting.find((d) => d.date >= todayStr) ?? lifting[lifting.length - 1]
  const date = picked && lifting.some((d) => d.date === picked) ? picked : (lifting.find((d) => d.date === todayStr) ?? upcoming).date
  const day = lifting.find((d) => d.date === date)!
  const session = sessions[date]

  const gp: GenProfile = { sex: p.sex, weightKg: p.weightKg, level: p.level, focus: p.focus, equipment: p.equipment ?? [], injuries: p.injuries ?? [], sessionMins: p.sessionMins ?? 60 }
  const loadout: Loadout = { units, platesKg: p.platesKg ?? [], dumbbellsKg: p.dumbbellsKg ?? [] }
  const sameBefore = lifting.filter((d) => d.focus === day.focus && d.date < date).length
  const loadableOf = (id: string) => loadableFor(getExercise(id).equipment, loadout)

  const begin = () => {
    let planned = generateSession(gp, { focus: day.focus as Focus, sessionIndex: sameBefore, deload, swaps, progress, loadout })
    if (day.shrunk) planned = shrinkSets(planned, 'shrunk')
    else if (day.light) planned = shrinkSets(planned, 'light')
    putSession(startSession(date, day.focus, planned, deload, Date.now()))
  }
  const swap = (i: number) => {
    if (!session) return
    const cur = session.exercises[i]
    const orig = cur.swappedFrom ?? cur.exId
    const nextId = nextSwap(cur.exId, orig, session.exercises.map((e) => e.exId), gp)
    if (!nextId) return
    const planned = plan(getExercise(nextId), gp, { focus: day.focus as Focus, deload: session.deload, progress, loadout })
    const kept = day.shrunk ? shrinkSets([planned], 'shrunk')[0] : day.light ? shrinkSets([planned], 'light')[0] : planned
    updateSession(date, (x) => swapExercise(x, i, { ...kept, sets: kept.sets.slice(0, cur.plan.length) }))
    if (nextId !== orig) setSwap(orig, nextId)
  }
  const moveTargets = wk.days.filter((d) => d.focus === 'Rest' && d.date >= todayStr)
  const movedHere = Object.entries(moves).find(([, to]) => to === date)
  const prog = session ? sessionProgress(session) : undefined
  const nextText = (d: DayPlan) => `${d.name} ${d.date.slice(5)}`

  return (
    <Page title="Workout" kicker={greet(p.name)}>
      <RestTimer
        endsAt={session?.restEndsAt}
        onSkip={() => updateSession(date, (x) => ({ ...x, restEndsAt: undefined }))}
        onAdd={() => updateSession(date, (x) => ({ ...x, restEndsAt: (x.restEndsAt ?? Date.now()) + 30000 }))}
      />

      {deload && (
        <Card className="border-accent">
          <p className="font-bold text-accent">Deload week (week {weekNo})</p>
          <p className="text-sm text-muted">Same exercises, 2 sets each, same weights. Easy on purpose so you come back stronger.</p>
          <Why>Every 5th week has about 60% of the normal sets. Muscles grow while you recover, and a lighter week stops tiredness building up.</Why>
        </Card>
      )}

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Choose a workout day">
        {lifting.map((d) => (
          <button key={d.date} aria-pressed={d.date === date} onClick={() => setPicked(d.date)}
            className={`min-h-12 shrink-0 rounded-xl border px-4 text-sm font-medium ${d.date === date ? 'border-accent bg-accent/15 text-accent' : 'border-line'}`}>
            {d.name}<span className="block text-xs font-normal text-muted">{d.focus}{sessions[d.date]?.finishedAt ? ' ✓' : ''}</span>
          </button>
        ))}
      </div>

      <Card>
        <p className="text-sm text-muted">{day.date === todayStr ? 'Today' : nextText(day)}</p>
        <h2 className="text-2xl font-extrabold">{day.focus} workout{day.light ? ' (light)' : ''}</h2>
        {day.date !== todayStr && day.date > todayStr && <p className="mt-1 text-sm text-muted">Not today? You can still do it early.</p>}
        {!session && (
          <>
            <button className={`${btnPrimary} mt-4`} onClick={begin}>Start workout</button>
            <Why>Built from your level ({p.level}), your equipment, your sore spots, and {p.sessionMins ?? 60} minutes. Rep ranges: 6-10 on big lifts, 8-12 on the rest.</Why>
          </>
        )}
        {session && prog && (
          <p className="mt-1 text-sm text-muted">{prog.sets} of {prog.planned} sets logged{session.finishedAt ? ' · finished ✓' : ''}</p>
        )}
      </Card>

      {!session && moveTargets.length > 0 && (
        <Card>
          <h3 className="font-bold">Move to another day</h3>
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Move workout">
            {moveTargets.map((d) => (
              <button key={d.date} className={btnGhost} onClick={() => { moveWorkout(date, d.date); setPicked(d.date) }}>
                {d.name}{d.busy ? ' (sport)' : ''}
              </button>
            ))}
          </div>
          {movedHere && <button className={`${btnGhost} mt-2`} onClick={() => { undoMove(date); setPicked(movedHere[0]) }}>Undo move</button>}
          <Why>One tap moves the whole workout to a rest day this week. Rest days are never left empty for two hard days in a row if you pick spread-out days.</Why>
        </Card>
      )}

      {session?.exercises.map((e, i) => (
        <ExerciseCard
          key={`${i}-${e.exId}`} log={e} units={units} level={p.level} loadable={loadableOf(e.exId)} platesKg={loadout.platesKg}
          locked={!!session.finishedAt}
          onLog={(reps, kg) => updateSession(date, (x) => logSet(x, i, { reps, kg }, Date.now()))}
          onUndo={() => updateSession(date, (x) => undoSet(x, i))}
          onRate={(r) => {
            const { session: next, result } = rateExercise(session, i, r, { loadable: loadableOf(e.exId), level: p.level })
            updateSession(date, () => next)
            if (!session.deload) setProgress(e.exId, result.target)
          }}
          onSwap={session.finishedAt ? undefined : () => swap(i)}
        />
      ))}

      {session && !session.finishedAt && prog && prog.sets > 0 && (
        <button className={btnPrimary} onClick={() => updateSession(date, (x) => finishSession(x, Date.now()))}>Finish workout</button>
      )}
      {session?.finishedAt && (
        <Card className="border-accent">
          <p className="text-lg font-bold text-accent">Workout complete 💪</p>
          <p className="text-sm text-muted">{prog?.sets} sets logged. Eat your protein today.</p>
          <Link to="/plan" className={`${btnGhost} mt-3 w-full`}>Back to my plan</Link>
        </Card>
      )}
    </Page>
  )
}
