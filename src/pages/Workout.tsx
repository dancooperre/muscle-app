import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { isComplete, useStore } from '../store'
import { Badge, Button, Card, Chip, LinkButton, ProgressBar, Screen, SectionTitle, Stat, Why } from '../components/ui'
import Icon from '../components/Icon'
import ExerciseCard from '../components/ExerciseCard'
import RestTimer from '../components/RestTimer'
import { movesForWeek, planWeek, weekKey, ymd } from '../lib/week'
import { generateSession, warmupFor, isDeloadWeek, nextSwap, plan, programWeek, shrinkSets, type GenProfile } from '../lib/program'
import { finishSession, isExerciseDone, logSet, rateExercise, restSeconds, sessionProgress, sessionStats, startSession, swapExercise, undoSet } from '../lib/session'
import { loadableFor, noLoadLabel, type Loadout } from '../lib/loading'
import type { Focus } from '../lib/plan'
import { getExercise } from '../data/exercises'
import { greet } from '../lib/name'
import { GENTLE_WEEKS, isHeavyBeginner } from '../lib/nutrition'
import { fmtWeight } from '../lib/units'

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
      <Screen title="Workout" kicker={greet(p.name)}>
        <Card><p className="font-semibold">No lifting planned</p><p className="mt-1 text-sm text-muted">Your plan is sports only. Change it in Settings, then Your answers.</p>
          <LinkButton to="/answers" className="mt-3" block>Your answers</LinkButton></Card>
      </Screen>
    )
  }
  const upcoming = lifting.find((d) => d.date >= todayStr) ?? lifting[lifting.length - 1]
  const date = picked && lifting.some((d) => d.date === picked) ? picked : (lifting.find((d) => d.date === todayStr) ?? upcoming).date
  const day = lifting.find((d) => d.date === date)!
  const session = sessions[date]

  const gp: GenProfile = { sex: p.sex, weightKg: p.weightKg, level: p.level, focus: p.focus, equipment: p.equipment ?? [], injuries: p.injuries ?? [], sessionMins: p.sessionMins ?? 60, gentle: p.goal === 'cut' && isHeavyBeginner(p) && weekNo <= GENTLE_WEEKS }
  const loadout: Loadout = { units, platesKg: p.platesKg ?? [], dumbbellsKg: p.dumbbellsKg ?? [], kettlebellsKg: p.kettlebellsKg ?? [] }
  const sameBefore = lifting.filter((d) => d.focus === day.focus && d.date < date).length
  const loadableOf = (id: string) => loadableFor(getExercise(id).equipment, loadout)

  const build = () => {
    const planned = generateSession(gp, { focus: day.focus as Focus, sessionIndex: sameBefore, deload, swaps, progress, loadout })
    return day.shrunk ? shrinkSets(planned, 'shrunk') : day.light ? shrinkSets(planned, 'light') : planned
  }
  const preview = session ? [] : build()
  const warmup = session ? [] : warmupFor(day.focus as Focus, gp)
  const begin = () => putSession(startSession(date, day.focus, build(), deload, Date.now()))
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
  const stats = session?.finishedAt ? sessionStats(session) : undefined
  const activeIdx = session ? session.exercises.findIndex((e) => !isExerciseDone(e)) : -1
  const when = day.date === todayStr ? 'Today' : `${day.name} ${day.date.slice(5)}`
  const restFor = session?.exercises.find((e) => e.sets.length > 0)?.exId

  return (
    <Screen title={`${day.focus} workout${day.light ? ' (light)' : ''}`} kicker={`${when} · ${greet(p.name)}`}
      subtitle={deload ? `Deload week ${weekNo}` : `Week ${weekNo}`}>
      <RestTimer
        endsAt={session?.restEndsAt}
        total={restFor ? restSeconds(session!.exercises.filter((e) => e.sets.length).at(-1)?.exId ?? restFor) : 90}
        onSkip={() => updateSession(date, (x) => ({ ...x, restEndsAt: undefined }))}
        onAdd={() => updateSession(date, (x) => ({ ...x, restEndsAt: (x.restEndsAt ?? Date.now()) + 30000 }))}
      />

      {lifting.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Choose a workout day">
          {lifting.map((d) => (
            <Chip key={d.date} on={d.date === date} onClick={() => setPicked(d.date)} className="shrink-0 px-3! leading-tight">
              {d.name}<span className="block text-xs font-normal opacity-70">{d.focus}{sessions[d.date]?.finishedAt ? ' ✓' : ''}</span>
            </Chip>
          ))}
        </div>
      )}

      {deload && (
        <Card tone="hero">
          <p className="font-bold text-accent">Deload week</p>
          <p className="text-sm text-muted">Same exercises, 2 sets each, same weights. Easy on purpose so you come back stronger.</p>
          <Why>Every 5th week has about 60% of the normal sets. Muscles grow while you recover, and a lighter week stops tiredness building up.</Why>
        </Card>
      )}

      {!session && (
        <>
          <Card tone="hero">
            <div className="flex gap-3">
              <Stat label="Exercises" value={preview.length} />
              <Stat label="Sets" value={preview.reduce((n, e) => n + e.sets.length, 0)} />
            </div>
            <Button size="lg" block className="mt-4" icon="bolt" onClick={begin}>Start workout</Button>
            <Why>Built from your level ({p.level}), your equipment, your sore spots, and {p.sessionMins ?? 60} minutes. Rep ranges: 6-10 on big lifts, 8-12 on the rest.</Why>
          </Card>
          {warmup.length > 0 && (
            <Card tone="flat">
              <p className="text-xs font-semibold uppercase tracking-widest text-muted">Warm up, 2 minutes</p>
              <p className="mt-1 text-sm">{warmup.map((w) => `${w.name} × ${w.reps}`).join(' · ')}</p>
              <Why>Easy bodyweight moves warm up the muscles you are about to train. Do them slowly, then start your first exercise.</Why>
            </Card>
          )}
          <div>
            <SectionTitle>What you will do</SectionTitle>
            <Card className="divide-y divide-line py-1!">
              {preview.map((e) => {
                const ex = getExercise(e.exId)
                return (
                  <div key={e.exId} className="flex min-h-14 items-center justify-between gap-3 py-2">
                    <div className="min-w-0"><p className="truncate font-semibold">{ex.name}</p><p className="truncate text-xs text-muted">{ex.primary.join(', ')}</p></div>
                    <p className="shrink-0 text-right text-sm tabular-nums"><span className="font-semibold text-accent">{e.sets.length} × {e.sets[0].reps}</span><br /><span className="text-muted">{noLoadLabel(ex.equipment, e.sets[0].kg) ?? fmtWeight(e.sets[0].kg, units)}</span></p>
                  </div>
                )
              })}
            </Card>
          </div>
          {moveTargets.length > 0 && (
            <Card>
              <h3 className="font-bold">Move to another day</h3>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Move workout">
                {moveTargets.map((d) => (
                  <Button key={d.date} variant="secondary" size="sm" onClick={() => { moveWorkout(date, d.date); setPicked(d.date) }}>
                    {d.name}{d.busy ? ' (sport)' : ''}
                  </Button>
                ))}
              </div>
              {movedHere && <Button variant="ghost" size="sm" icon="undo" className="mt-1" onClick={() => { undoMove(date); setPicked(movedHere[0]) }}>Undo move</Button>}
              <Why>One tap moves the whole workout to a rest day this week.</Why>
            </Card>
          )}
        </>
      )}

      {session && prog && !stats && (
        <Card className="py-3!">
          <div className="mb-2 flex items-center justify-between text-sm"><span className="font-semibold">Progress</span><span className="tabular-nums text-muted">{prog.sets} of {prog.planned} sets</span></div>
          <ProgressBar value={prog.sets} max={prog.planned} label="Sets logged" />
        </Card>
      )}

      {stats && (
        <Card tone="hero">
          <div className="flex items-center gap-2 text-accent"><Icon name="trophy" size={22} /><p className="text-lg font-extrabold">Workout complete</p></div>
          <div className="mt-3 flex gap-3">
            <Stat label="Sets" value={stats.sets} />
            <Stat label="Time" value={stats.minutes} unit="min" />
          </div>
          <p className="mt-3 text-sm text-muted">Total lifted: {fmtWeight(stats.volumeKg, units)}.{stats.raised > 0 ? ` ${stats.raised} ${stats.raised === 1 ? 'exercise goes' : 'exercises go'} up in weight next time.` : ' Keep the weights next time and add reps.'} Eat your protein today.</p>
          <LinkButton to="/plan" block className="mt-3">Back to my plan</LinkButton>
        </Card>
      )}

      {session?.exercises.map((e, i) => (
        <ExerciseCard
          key={`${i}-${e.exId}`} log={e} units={units} level={p.level} loadable={loadableOf(e.exId)} platesKg={loadout.platesKg}
          locked={!!session.finishedAt} active={i === activeIdx} index={i}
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
        <Button size="lg" block variant={prog.sets >= prog.planned ? 'primary' : 'secondary'} onClick={() => updateSession(date, (x) => finishSession(x, Date.now()))}>Finish workout</Button>
      )}
      {session && !session.finishedAt && <span className="sr-only"><Badge>{prog?.sets} sets</Badge></span>}
    </Screen>
  )
}
