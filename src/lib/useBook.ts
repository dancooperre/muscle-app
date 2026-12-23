import { getExercise } from '../data/exercises'
import { useStore } from '../store'
import { fixWorkout, type SetFix } from './fix'
import { addExercise, changeDate, changeExercise, clearExercise, editSession, finishLate } from './history'
import { loadableFor, type Loadout } from './loading'
import { applyMax } from './strength'
import type { SessionLog } from './session'

/** Changing one finished workout. Every change is saved at once, and the targets, records and maxes follow. */
export function useBook(key: string) {
  const { profile: p, units, editBook } = useStore()
  const loadout: Loadout = { units, platesKg: p.platesKg ?? [], dumbbellsKg: p.dumbbellsKg ?? [], kettlebellsKg: p.kettlebellsKg ?? [] }
  const loadable = (id: string) => loadableFor(getExercise(id).equipment, loadout)
  const edit = (f: (s: SessionLog) => SessionLog | undefined) => editBook((b) => editSession(b, key, f))
  return {
    loadable,
    fix: (i: number, f: SetFix) => editBook((b) => {
      const s = b.sessions[key], id = s?.exercises[i]?.exId
      if (!id) return {}
      const r = applyMax(fixWorkout(s, i, f, { loadable: loadable(id), level: p.level ?? 'beginner' }, Date.now()), i, b.maxes[id], s.date), out = editSession(b, key, () => r.session)
      // a max from a later day is newer than this workout
      const newer = b.maxes[id] && b.maxes[id].at > s.date
      return { ...out, ...(r.max && !newer ? { maxes: { ...(out.maxes ?? b.maxes), [id]: r.max } } : {}) }
    }),
    swap: (i: number, exId: string) => edit((s) => changeExercise(s, i, exId)),
    clear: (i: number) => edit((s) => clearExercise(s, i)),
    add: (exId: string) => editBook((b) => editSession(b, key, (s) => addExercise(s, exId, b.progress[exId], Date.now()))),
    finish: () => edit(finishLate),
    remove: () => edit(() => undefined),
    /** Gives the new place of the workout. */
    move: (date: string): string => { let to = key; editBook((b) => { const { key: k, ...rest } = changeDate(b, key, date); to = k; return rest }); return to },
  }
}
