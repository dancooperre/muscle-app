import { DEFAULT_MOVE, DEFAULT_REST, MAX_CIRCUIT, type Block, type Item, type Layout } from './blocks'
import { getExercise, repUnit } from '../data/exercises'
import type { Loadout } from './loading'
import { caution } from './picker'
import type { GenProfile } from './program'
import { MAX_ROTATION, groupUp, mendLight, tickOff, toRounds, type Day } from './rotation'
import { restSeconds, type ExerciseLog, type SessionLog } from './session'
import { findItem, insertInPart, newLift, tidyBlocks, uid, type DBlock, type DDay, type DLift } from './plandraft'

/**
 * The workout as a grid (Dan, December 23, 2026): a row is one rotation, the exercises in it go sideways, and the next
 * row is the next rotation. These are the changes people make to it, for a workout of today and for their own plan.
 */
export type Dir = 'left' | 'right' | 'up' | 'down'
/** A row shows this many places, so the columns line up. */
export const COLUMNS = 4

/** Where new exercises go. They stay together in one row when they fit, and otherwise fill new rows that mix muscles. */
export function intoRows(ids: string[], have: number, complex = false): { join: string[]; rows: string[][] } {
  // a complex is one row in the order they picked, because one bell goes from move to move
  if (complex && !have) return { join: [], rows: Array.from({ length: Math.ceil(ids.length / MAX_CIRCUIT) }, (_, i) => ids.slice(i * MAX_CIRCUIT, (i + 1) * MAX_CIRCUIT)) }
  if (have + ids.length <= (have ? MAX_CIRCUIT : MAX_ROTATION)) return have ? { join: ids, rows: [] } : { join: [], rows: ids.length ? [ids] : [] }
  return { join: [], rows: groupUp(ids).map((g) => g.map((i) => ids[i])) }
}
/** Where a cell goes: another place in its row, another row, or a new row below the last one (`row` is then one too many). */
export function target(sizes: number[], row: number, col: number, dir: Dir): { row: number; col: number } | undefined {
  if (dir === 'left' || dir === 'right') {
    const c = col + (dir === 'left' ? -1 : 1)
    return c >= 0 && c < sizes[row] ? { row, col: c } : undefined
  }
  const r = row + (dir === 'up' ? -1 : 1)
  if (r < 0) return undefined
  if (r >= sizes.length) return sizes[row] > 1 ? { row: r, col: 0 } : undefined
  return sizes[r] < MAX_CIRCUIT ? { row: r, col: Math.min(col, sizes[r]) } : undefined
}

// ---- a workout of today ----------------------------------------------------------------------------------
type Lift = Extract<Item, { type: 'lift' }>
const liftsOf = (b: Block) => b.items.filter((it): it is Lift => it.type === 'lift')
/** The rows of the grid. Timed work, such as a walk in the middle of a workout, is not a row. */
export const gridRows = (l: Layout): Block[] => l.blocks.filter((b) => b.part === 'workout' && b.kind !== 'timed')
const freeId = (l: Layout, base: string): string => { let id = base; while (l.blocks.some((b) => b.id === id)) id += 'a'; return id }

/** Put these items in a row. One exercise is plain sets, more is a rotation where everyone does the same rounds. */
function shape(s: SessionLog, b: Block, items: Item[], rounds: number): { session: SessionLog; block: Block } {
  const lifts = items.filter((it): it is Lift => it.type === 'lift')
  if (items.length === 1) return { session: s, block: { id: b.id, part: 'workout', kind: 'straight', items, moveSec: 0, restSec: lifts[0] ? restSeconds(s.exercises[lifts[0].ex].exId) : DEFAULT_REST } }
  const session = { ...s, exercises: s.exercises.map((e, i) => (lifts.some((it) => it.ex === i) ? toRounds(e, rounds) : e)) }
  return { session, block: b.kind === 'circuit' ? { ...b, items, rounds, ...(b.moveSec || lifts.every((it) => getExercise(s.exercises[it.ex].exId).equipment === 'kettlebells') ? {} : { moveSec: DEFAULT_MOVE }) } : { id: b.id, part: 'workout', kind: 'circuit', items, rounds, restSec: DEFAULT_REST, moveSec: DEFAULT_MOVE } }
}
const roundsOf = (s: SessionLog, b: Block) => b.rounds ?? s.exercises[liftsOf(b)[0]?.ex]?.plan.length ?? 3

/** Add exercises to a row, or to a new row at the bottom. They keep the order they were ticked in. */
export function addToRow(s: SessionLog, l: Layout, rowId: string | undefined, logs: ExerciseLog[], light = true, complex = false): Day {
  const fresh = logs.filter((e, i) => !s.exercises.some((x) => x.exId === e.exId) && logs.findIndex((x) => x.exId === e.exId) === i)
  if (!fresh.length) return { session: s, layout: l }
  const ids = fresh.map((e) => e.exId), from = s.exercises.length
  const at = l.blocks.find((b) => b.id === rowId && b.part === 'workout' && b.kind !== 'timed')
  let session: SessionLog = { ...s, exercises: [...s.exercises, ...fresh], off: s.off?.filter((e) => !ids.includes(e.exId)) }
  const item = (id: string): Lift => ({ type: 'lift', ex: from + ids.indexOf(id) })
  const { join, rows } = intoRows(ids, at?.items.length ?? 0, complex)
  let blocks = l.blocks
  if (at && join.length) {
    const r = shape(session, at, [...at.items, ...join.map(item)], roundsOf(s, at))
    session = r.session
    blocks = blocks.map((b) => (b.id === at.id ? r.block : b))
    if (isComplex(at, s)) ({ session, layout: { blocks } } = setComplex(session, { blocks }, at.id, true)) // the new move gets the same bell
  }
  // new rows go right below the row they did not fit in, or at the end of the workout
  let pos = (at ? blocks.findIndex((b) => b.id === at.id) : blocks.findLastIndex((b) => b.part !== 'cooldown')) + 1
  for (const row of rows) {
    const id = freeId({ blocks }, `g${item(row[0]).ex}`)
    const r = shape(session, { id, part: 'workout', kind: 'straight', items: [], restSec: DEFAULT_REST, moveSec: 0 }, row.map(item), session.exercises[item(row[0]).ex].plan.length)
    session = r.session
    blocks = [...blocks.slice(0, pos), r.block, ...blocks.slice(pos)]
    if (complex) ({ session, layout: { blocks } } = setComplex(session, { blocks }, id, true))
    pos++
  }
  return { session, layout: mendLight(session, { blocks }, light) }
}

/** Can this exercise go that way? Undefined means the button is off. */
export function cellTarget(l: Layout, ex: number, dir: Dir) {
  const rows = gridRows(l), row = rows.findIndex((b) => liftsOf(b).some((it) => it.ex === ex))
  if (row < 0) return undefined
  return target(rows.map((b) => b.items.length), row, rows[row].items.findIndex((it) => it.type === 'lift' && it.ex === ex), dir)
}
export function moveCell(s: SessionLog, l: Layout, ex: number, dir: Dir): Day {
  const to = cellTarget(l, ex, dir)
  if (!to) return { session: s, layout: l }
  const rows = gridRows(l), from = rows.find((b) => liftsOf(b).some((it) => it.ex === ex))!
  const it = from.items.find((x) => x.type === 'lift' && x.ex === ex)!, rest = from.items.filter((x) => x !== it)
  if (dir === 'left' || dir === 'right') {
    const items = [...rest.slice(0, to.col), it, ...rest.slice(to.col)]
    const layout = { blocks: l.blocks.map((b) => (b.id === from.id ? { ...b, items } : b)) }
    return { session: s, layout: mendLight(s, layout, false) }
  }
  const host = rows[to.row], n = roundsOf(s, from)
  let session = s
  const put = (b: Block, items: Item[], rounds: number): Block => { const r = shape(session, b, items, rounds); session = r.session; return r.block }
  const blocks = l.blocks.flatMap((b): Block[] => {
    if (b.id === from.id) return [
      ...(rest.length ? [put(b, rest, n)] : []),
      ...(host ? [] : [put({ id: freeId(l, `g${ex}`), part: 'workout', kind: 'straight', items: [], restSec: DEFAULT_REST, moveSec: 0 }, [it], n)]),
    ]
    return host && b.id === host.id ? [put(b, [...b.items.slice(0, to.col), it, ...b.items.slice(to.col)], roundsOf(s, b))] : [b]
  })
  return { session, layout: mendLight(session, { blocks }, false) }
}
/** Take a whole row out. Its exercises wait under "Not today". A workout keeps at least one exercise, unless `empty`. */
export function removeRow(s: SessionLog, l: Layout, rowId: string, empty = false): Day {
  const ids = liftsOf(l.blocks.find((b) => b.id === rowId) ?? { items: [] as Item[] } as Block).map((it) => s.exercises[it.ex].exId)
  if (!empty && ids.length >= s.exercises.length) return { session: s, layout: l }
  return ids.reduce<Day>((d, id) => tickOff(d.session, d.layout, d.session.exercises.findIndex((e) => e.exId === id), empty), { session: s, layout: l })
}
/** Trade places with the row above or below, past anything in between that is not a row. */
function trade<T extends { id: string }>(all: T[], rows: T[], id: string, dir: -1 | 1): T[] {
  const i = rows.findIndex((b) => b.id === id), a = rows[i], b = rows[i + dir]
  return a && b ? all.map((x) => (x === a ? b : x === b ? a : x)) : all
}
export const moveRow = (s: SessionLog, l: Layout, rowId: string, dir: -1 | 1): Day => ({ session: s, layout: mendLight(s, { blocks: trade(l.blocks, gridRows(l), rowId, dir) }, false) })

// ---- kettlebell complex ------------------------------------------------------------------------------------
/** Few enough that the last move is as clean as the first. */
export const COMPLEX_REPS = 6
const allBells = (ids: string[]) => ids.length > 1 && ids.every((id) => getExercise(id).equipment === 'kettlebells')
const exIds = (b: Block, s: SessionLog) => liftsOf(b).map((it) => s.exercises[it.ex]?.exId ?? '')
export const canComplex = (b: Block, s: SessionLog): boolean => b.kind === 'circuit' && b.items.length === liftsOf(b).length && allBells(exIds(b, s))
/** One bell, no pause between the moves. It rests only after the whole row. */
export const isComplex = (b: Block, s: SessionLog): boolean => b.moveSec === 0 && canComplex(b, s)
/**
 * Everyone uses the same bell, so the move with the lightest weight decides. `lighter` keeps the saved weight of the
 * other moves as it was. Switching it off gives each move its own weight back.
 */
export function setComplex(s: SessionLog, l: Layout, rowId: string, on: boolean, own?: (exId: string) => ExerciseLog): Day {
  const b = l.blocks.find((x) => x.id === rowId)
  if (!b || !canComplex(b, s)) return { session: s, layout: l }
  const mine = new Set(liftsOf(b).map((it) => it.ex)), kg = Math.min(...[...mine].map((i) => s.exercises[i].target.kg))
  const exercises = s.exercises.map((e, i): ExerciseLog => {
    if (!mine.has(i)) return e
    if (!on) { const back = own?.(e.exId); return back ? toRounds({ ...e, target: back.target, range: back.range, plan: back.plan, lighter: undefined }, e.plan.length) : { ...e, lighter: undefined } }
    const reps = repUnit(e.exId) === 'sec' ? e.target.reps : COMPLEX_REPS
    return { ...e, target: { kg, reps }, range: [reps, reps], plan: e.plan.map((p) => ({ ...p, kg, reps })), lighter: true, sugg: undefined, push: undefined }
  })
  return { session: { ...s, exercises }, layout: { blocks: l.blocks.map((x) => (x.id === rowId ? { ...x, moveSec: on ? 0 : DEFAULT_MOVE } : x)) } }
}
/** A complex the app would put together: hinge, pull, up to the shoulder, squat, overhead. New people get the simple ones. */
const READY = ['kb-swing', 'kb-row', 'kb-clean', 'kb-rack-squat', 'kb-push-press'], READY_NEW = ['kb-deadlift', 'kb-row', 'kb-goblet-squat', 'kb-half-kneeling-press']
const SPARE = ['kb-rdl', 'kb-goblet-squat', 'kb-reverse-lunge', 'kb-curl', 'kb-suitcase-deadlift', 'kb-sit-up', 'kb-floor-press']
export function readyComplex(p: GenProfile, loadout: Loadout, used: string[]): string[] {
  const list = p.level === 'new' ? READY_NEW : READY
  const ok = (id: string) => !used.includes(id) && !caution(getExercise(id), p, loadout)
  return [...list.filter(ok), ...SPARE.filter((id) => !list.includes(id) && ok(id))].slice(0, list.length)
}

// ---- a day of their own plan ------------------------------------------------------------------------------
export const planRows = (d: DDay): DBlock[] => d.blocks.filter((b) => b.part === 'workout' && b.kind !== 'timed')
const planShape = (b: DBlock, items: DBlock['items'], rounds: number): DBlock =>
  items.length > 1 ? { ...b, kind: 'circuit', items, rounds, ...(b.complex && !allBells(items.map((it) => (it.type === 'lift' ? it.exId : ''))) ? { complex: undefined } : {}) } : { ...b, kind: 'straight', rounds: undefined, complex: undefined, items: items.map((it) => (it.type === 'lift' ? { ...it, sets: rounds } : it)) }
const planRounds = (b: DBlock): number => b.rounds ?? (b.items[0] as DLift | undefined)?.sets ?? 3

const planIds = (b: DBlock) => b.items.map((it) => (it.type === 'lift' ? it.exId : ''))
export const canPlanComplex = (b: DBlock): boolean => b.kind === 'circuit' && b.items.every((it) => it.type === 'lift') && allBells(planIds(b))
export const setPlanComplex = (b: DBlock, on: boolean): DBlock => {
  if (!canPlanComplex(b)) return b
  if (!on) return { ...b, complex: undefined }
  return { ...b, complex: true, items: b.items.map((it) => (it.type === 'lift' && repUnit(it.exId) !== 'sec' ? { ...it, repsMin: COMPLEX_REPS, repsMax: COMPLEX_REPS } : it)) }
}

const again = (b: DBlock) => (b.complex ? setPlanComplex(b, true) : b)
export function addToPlanRow(day: DDay, rowId: string | undefined, ids: string[], complex = false): DDay {
  const room = 40 - day.blocks.reduce((n, b) => n + b.items.filter((it) => it.type === 'lift').length, 0)
  const list = ids.slice(0, Math.max(0, room))
  if (!list.length) return day
  const at = planRows(day).find((b) => b.id === rowId), { join, rows } = intoRows(list, at?.items.length ?? 0, complex)
  if (at && join.length) return { ...day, blocks: day.blocks.map((b) => (b.id === at.id ? again(planShape(b, [...b.items, ...join.map((id) => newLift(id))], planRounds(b))) : b)) }
  const made = rows.map((r) => planShape({ id: uid('b'), part: 'workout', kind: 'straight', items: [] }, r.map((id) => newLift(id)), 3)).map((b) => (complex ? setPlanComplex(b, true) : b))
  if (!at) return { ...day, blocks: made.reduce(insertInPart, day.blocks) }
  return { ...day, blocks: day.blocks.flatMap((b) => (b.id === at.id ? [b, ...made] : [b])) }
}
export function planCellTarget(day: DDay, itemId: string, dir: Dir) {
  const rows = planRows(day), row = rows.findIndex((b) => b.items.some((it) => it.id === itemId))
  return row < 0 ? undefined : target(rows.map((b) => b.items.length), row, rows[row].items.findIndex((it) => it.id === itemId), dir)
}
export function movePlanCell(day: DDay, itemId: string, dir: Dir): DDay {
  const to = planCellTarget(day, itemId, dir), at = findItem(day, itemId)
  if (!to || !at) return day
  const rows = planRows(day), from = day.blocks[at.b], it = from.items[at.k], rest = from.items.filter((x) => x.id !== itemId), host = rows[to.row]
  if (dir === 'left' || dir === 'right') return { ...day, blocks: day.blocks.map((b) => (b.id === from.id ? { ...b, items: [...rest.slice(0, to.col), it, ...rest.slice(to.col)] } : b)) }
  const n = planRounds(from)
  return tidyBlocks({ ...day, blocks: day.blocks.flatMap((b) => {
    if (b.id === from.id) return [planShape(b, rest, n), ...(host ? [] : [planShape({ id: uid('b'), part: 'workout', kind: 'straight', items: [] }, [it], n)])]
    return host && b.id === host.id ? [planShape(b, [...b.items.slice(0, to.col), it, ...b.items.slice(to.col)], planRounds(b))] : [b]
  }) })
}
export const movePlanRow = (day: DDay, rowId: string, dir: -1 | 1): DDay => ({ ...day, blocks: trade(day.blocks, planRows(day), rowId, dir) })
export const removePlanRow = (day: DDay, rowId: string): DDay => ({ ...day, blocks: day.blocks.filter((b) => b.id !== rowId) })
