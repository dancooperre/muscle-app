import { ABS_MOVES } from '../data/abs'
import { getExercise } from '../data/exercises'
import { HOW, sideName, type AbsRun, type AbsStep } from '../lib/abs'
import { useStore } from '../store'
import Demo from './Demo'
import Runner, { type Showing } from './Runner'

const show = (s: AbsStep): Showing => {
  const ex = getExercise(s.id), clip = ex.demo?.type === 'clip'
  return {
    name: ex.name, side: sideName(s), how: HOW[ABS_MOVES[s.id].how], steps: clip ? undefined : ex.steps,
    body: clip ? <Demo key={s.id} ex={ex} compact /> : <ul className="space-y-1">{ex.tips.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="text-accent">•</span><span>{t}</span></li>)}</ul>,
  }
}
const get = () => useStore.getState().abs, set = (r: AbsRun) => useStore.getState().setAbs(r)

/** The clock of a quick ab workout. */
export default function AbsRunner({ run, onEnd }: { run: AbsRun; onEnd: () => void }) {
  return <Runner run={run} onEnd={onEnd} label="Quick ab workout" get={get} set={set} show={show} foot="Stop when something hurts. Rest sooner when your back starts to sag or arch." />
}
