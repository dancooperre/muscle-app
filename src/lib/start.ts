import type { GearId } from '../data/gear'
import { getExercise } from '../data/exercises'
import { COOL_CARDIO, EASY_CARDIO } from '../data/warmups'
import { layoutTimes, changeSets, type Block, type Item, type Layout, type Part } from './blocks'
import { nearest, nextBelow } from './loading'
import type { ExerciseLog, SessionLog } from './session'
import type { SpotAnswer } from './spot'

/** "What are you doing today?" It only ever changes today. */
export type StartChoice = 'full' | 'noWarm' | 'noCool' | 'main'
export const START_LABEL: Record<StartChoice, string> = { full: 'Full workout', noWarm: 'Skip warm-up', noCool: 'Skip cool-down', main: 'Just the main workout' }
export interface StartOptions {
  choice: StartChoice
  /** keep the light sets of the first big lift when the warm-up is skipped */
  light: boolean
  /** warm-up and cool-down equipment that is not available today */
  missing: GearId[]
}
/** Saved with the workout, so a skipped part is never read as unfinished. */
export interface StartInfo extends StartOptions { /** who could help today */ spot?: SpotAnswer }

export const hasPart = (l: Layout, p: Part): boolean => l.blocks.some((b) => b.part === p)
const isLight = (b: Block) => b.items.length > 0 && b.items.every((i) => i.type === 'light')
export const hasLightSets = (l: Layout): boolean => l.blocks.some(isLight)

/** Only the choices that change something for this workout. */
export function choicesFor(l: Layout): StartChoice[] {
  const w = hasPart(l, 'warmup'), c = hasPart(l, 'cooldown')
  return ['full', ...(w ? ['noWarm' as const] : []), ...(c ? ['noCool' as const] : []), ...(w && c ? ['main' as const] : [])]
}
export const skipsWarmup = (c: StartChoice) => c === 'noWarm' || c === 'main'
export const skipsCooldown = (c: StartChoice) => c === 'noCool' || c === 'main'

const KNOWN = new Map([...EASY_CARDIO, ...COOL_CARDIO].map((m) => [m.id, m]))
/** Warm-up lines from someone's own plan have no tag, so go by the words in them. */
const WORDS: [RegExp, GearId][] = [
  [/treadmill/i, 'treadmill'], [/\b(row(ing)? machine|rower|erg)\b/i, 'rower'], [/elliptical/i, 'elliptical'], [/stair ?(climber|master|mill)/i, 'stairs'],
  [/(jump|skipping) rope/i, 'rope'], [/\b(swim|pool)/i, 'pool'], [/\b(bike|cycling|cycle|spin)\b/i, 'bike'],
]
export function moveGear(it: Item): GearId | undefined {
  if (it.type !== 'move') return undefined
  const k = KNOWN.get(it.id)
  if (k) return k.needs[0] as GearId | undefined
  return WORDS.find(([re]) => re.test(it.name))?.[1]
}
export interface PartGear { id: GearId; name: string }
/** Equipment used by the parts that are still in today's workout. Empty means there is nothing to ask. */
export function gearInUse(l: Layout, choice: StartChoice): PartGear[] {
  const out: PartGear[] = []
  for (const b of l.blocks) {
    if (b.part === 'workout' || (b.part === 'warmup' && skipsWarmup(choice)) || (b.part === 'cooldown' && skipsCooldown(choice))) continue
    for (const it of b.items) {
      const g = moveGear(it)
      if (g && it.type === 'move' && !out.some((x) => x.id === g)) out.push({ id: g, name: it.name })
    }
  }
  return out
}

const NO_GEAR: Record<'warmup' | 'cooldown', Item & { type: 'move' }> = {
  warmup: { type: 'move', seconds: 0, ...pick(EASY_CARDIO[EASY_CARDIO.length - 1]) },
  cooldown: { type: 'move', seconds: 0, ...pick(COOL_CARDIO[COOL_CARDIO.length - 1]) },
}
function pick(m: { id: string; name: string; cues: string[] }) { return { id: m.id, name: m.name, cues: m.cues } }

/** Today's layout. The saved default times and equipment are never touched. */
export function applyStart(l: Layout, o: StartOptions): Layout {
  const blocks: Block[] = []
  for (const b of l.blocks) {
    if (b.part === 'workout') { blocks.push(b); continue }
    if (b.part === 'warmup' && skipsWarmup(o.choice)) { if (o.light && isLight(b)) blocks.push(b); continue }
    if (b.part === 'cooldown' && skipsCooldown(o.choice)) continue
    const part = b.part
    blocks.push(!o.missing.length ? b : { ...b, items: b.items.map((it) => {
      const g = moveGear(it)
      return it.type === 'move' && g && o.missing.includes(g) ? { ...NO_GEAR[part], seconds: it.seconds } : it
    }) })
  }
  return { blocks }
}
export const totalSeconds = (l: Layout, s: SessionLog, o: StartOptions): number => layoutTimes(applyStart(l, o), s).totalSec

/** Light sets matter most before a heavy barbell lift, so keeping them is the default there. */
export function lightDefault(l: Layout, s: SessionLog): boolean {
  const it = l.blocks.find(isLight)?.items[0]
  const ex = it && it.type === 'light' ? s.exercises[it.ex] : undefined
  return !!ex && getExercise(ex.exId).equipment === 'barbell'
}

// ---- setting the weights before starting -------------------------------------------------------
/** A new weight or reps for one exercise today. Lighter back-off sets keep their distance from the top set. */
export function editTarget(e: ExerciseLog, next: { kg?: number; reps?: number }, loadable: number[]): ExerciseLog {
  const kg = next.kg ?? e.target.kg
  const reps = Math.max(1, Math.round(next.reps ?? e.target.reps))
  const delta = reps - e.target.reps
  const plan = e.plan.map((p) => {
    let w = p.kg
    if (next.kg !== undefined) {
      if (p.kind === 'back') { const back = nearest(loadable, kg * 0.9); w = back < kg ? back : nextBelow(loadable, kg) ?? kg } else w = kg
    }
    return { ...p, kg: w, reps: Math.max(1, p.reps + delta) }
  })
  return { ...e, plan, target: { kg, reps }, edited: true, ...(next.kg !== undefined ? { ask: undefined } : {}) }
}
export function editStart(s: SessionLog, i: number, next: { kg?: number; reps?: number }, loadable: number[]): SessionLog {
  return { ...s, exercises: s.exercises.map((e, k) => (k === i ? editTarget(e, next, loadable) : e)) }
}
/** One more or one fewer set. In a circuit that is a round for everyone in it. */
export function editSets(s: SessionLog, l: Layout, i: number, delta: 1 | -1): { session: SessionLog; layout: Layout } {
  for (const b of l.blocks) {
    const at = b.items.findIndex((it) => it.type === 'lift' && it.ex === i)
    if (at >= 0) return changeSets(s, l, b.id, delta, at)
  }
  return { session: s, layout: l }
}
/** Accepting the list: every weight is now set, so nothing is asked again during the workout. */
export const acceptWeights = (s: SessionLog): SessionLog => ({ ...s, exercises: s.exercises.map((e) => (e.ask ? { ...e, ask: undefined } : e)) })
