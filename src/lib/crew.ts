import { getExercise } from '../data/exercises'
import { DEFAULT_MOVE, moveAfter, restOf, setSeconds, type Block, type Item, type Layout } from './blocks'
import { doneIds, isSkipped, pending, startClock, type Step } from './gym'
import { logSet, nextSet, restSeconds, undoSet, type SessionLog } from './session'
import { spotOf } from './spot'

/** People training together on one phone. The phone owner is always first, with id "me". */
export const ME = 'me'
export const MAX_CREW = 4
export interface Person { id: string; name: string }
export interface PartnerSet { p: string; ex: number; reps: number; kg: number; at: number; skipped?: boolean }
export interface Crew {
  people: Person[]
  /** someone spots the big presses */
  spot: boolean
  /** each partner's weight, by person and exercise */
  kg: Record<string, Record<string, number>>
  /** partners' sets. The owner's sets stay in the workout itself, so partners never touch their records. */
  log: PartnerSet[]
  /** sets that were done before someone joined, by person and exercise position */
  credit?: Record<string, Record<number, number>>
  /** when each person last finished an exercise, for their rest */
  last?: Record<string, number>
  /** finished turns, newest last, so Back can undo one */
  /** blocks they moved to later */
  later?: string[]
  turns?: { at: number; step?: string; owner?: number; skipped?: boolean }[]
}
export interface Role { p: Person; kind: 'lift' | 'second' | 'spot' | 'rest'; ex?: number; /** who they spot */ for?: string }
export interface Turn { blockId: string; round: number; rounds: number; roles: Role[]; work: number; before: { kind: 'rest' | 'move'; sec: number } }

export const crewOn = (s: SessionLog): s is SessionLog & { crew: Crew } => (s.crew?.people.length ?? 0) > 1

type Lift = Extract<Item, { type: 'lift' }>
const liftsOf = (b: Block): Lift[] => b.items.filter((i): i is Lift => i.type === 'lift')
const roundsOf = (b: Block, ex: number, s: SessionLog) => (b.kind === 'circuit' ? b.rounds ?? 1 : s.exercises[ex]?.plan.length ?? 0)

/** Sets a person has behind them on one exercise, done or skipped. */
function countOf(s: SessionLog, steps: Step[] | undefined, p: string, ex: number): number {
  if (p === ME) {
    if (!steps) return s.exercises[ex]?.sets.length ?? 0
    const mine = steps.filter((x) => x.kind === 'set' && x.ex === ex), done = doneIds(s, steps)
    return mine.filter((x) => done.has(x.id) || isSkipped(s, x.id)).length
  }
  return (s.crew?.log.filter((x) => x.p === p && x.ex === ex).length ?? 0) + (s.crew?.credit?.[p]?.[ex] ?? 0)
}

/**
 * Who does what for one turn. The lift that needs a spotter goes first and gets one before
 * anyone is given another exercise. Nobody shares a station, and a spotter only spots.
 */
export function assign(people: Person[], items: number[], left: (p: string, ex: number) => boolean, needsSpotter: (ex: number) => boolean): Role[] {
  const roles = new Map<string, Role>()
  const taken = new Set<number>()
  const todo = (p: Person) => items.filter((ex) => left(p.id, ex)).length
  const lead = items.find((ex) => needsSpotter(ex) && people.some((p) => left(p.id, ex)))
  if (lead !== undefined && people.length > 1) {
    const lifter = people.find((p) => left(p.id, lead))!
    roles.set(lifter.id, { p: lifter, kind: 'lift', ex: lead })
    taken.add(lead)
    // whoever has the least left to do spots, so the others keep moving
    const rest = people.filter((p) => p !== lifter)
    const spotter = rest.reduce((a, b) => (todo(b) <= todo(a) ? b : a))
    roles.set(spotter.id, { p: spotter, kind: 'spot', for: lifter.name, ex: lead })
  }
  // the person with the most left picks first
  for (const p of people.filter((x) => !roles.has(x.id)).sort((a, b) => todo(b) - todo(a))) {
    const ex = items.find((e) => left(p.id, e) && !taken.has(e) && !needsSpotter(e))
    if (ex === undefined) { roles.set(p.id, { p, kind: 'rest' }); continue }
    roles.set(p.id, { p, kind: [...roles.values()].some((r) => r.kind === 'lift') ? 'second' : 'lift', ex })
    taken.add(ex)
  }
  return people.map((p) => roles.get(p.id)!)
}
const needs = (s: SessionLog) => (ex: number) => !!s.crew?.spot && spotOf(s.exercises[ex].exId) === 'spotter'
export const working = (r: Role): r is Role & { ex: number } => (r.kind === 'lift' || r.kind === 'second') && r.ex !== undefined

/** Rest someone needs before this exercise: always the full rest before a big lift. In a circuit, smaller moves only need the move time. */
const needRest = (b: Block, ex: number, s: SessionLog): number => {
  const it = liftsOf(b).find((x) => x.ex === ex)!
  if (b.kind !== 'circuit') return restOf(it, b, s)
  return getExercise(s.exercises[ex].exId).big ? restSeconds(s.exercises[ex].exId) : 0
}
const moveSec = (b: Block, roles: Role[]) => {
  const list = roles.filter(working).map((r) => liftsOf(b).find((x) => x.ex === r.ex)!).filter(Boolean)
  return b.moveSec || list.length === 0 ? Math.max(b.moveSec, ...list.map((x) => moveAfter(x, b))) || DEFAULT_MOVE : DEFAULT_MOVE
}

function nextRoles(b: Block, s: SessionLog, count: (p: string, ex: number) => number): { roles: Role[]; round: number; rounds: number } | undefined {
  const people = s.crew!.people, items = liftsOf(b).map((x) => x.ex).filter((ex) => s.exercises[ex])
  let round = Infinity, rounds = 1
  for (const p of people) for (const ex of items) { const of = roundsOf(b, ex, s); rounds = Math.max(rounds, of); if (count(p.id, ex) < of) round = Math.min(round, count(p.id, ex) + 1) }
  if (round === Infinity) return undefined
  const left = (p: string, ex: number) => count(p, ex) < Math.min(round, roundsOf(b, ex, s))
  return { roles: assign(people, items, left, needs(s)), round, rounds }
}

const blocksInOrder = (l: Layout, s: SessionLog): Block[] => {
  const list = l.blocks.filter((b) => b.part === 'workout' && b.kind !== 'timed' && !s.ended?.rows.includes(b.id)), later = s.crew?.later ?? []
  return [...list.filter((b) => !later.includes(b.id)), ...later.flatMap((id) => list.find((b) => b.id === id) ?? [])]
}
/** Do later: this block goes after the others that are still open. */
export function turnLater(s: SessionLog, l: Layout, steps: Step[], blockId: string): SessionLog {
  if (!crewOn(s)) return s
  const open = blocksInOrder(l, s).some((b) => b.id !== blockId && nextRoles(b, s, (p, ex) => countOf(s, steps, p, ex)))
  return open ? { ...s, clock: undefined, crew: { ...s.crew, later: [...(s.crew.later ?? []).filter((x) => x !== blockId), blockId] } } : s
}

/** The turn to do now, or undefined when it is time for the warm-up, the cool-down or the end. */
export function currentTurn(s: SessionLog, l: Layout, steps: Step[], now: number): Turn | undefined {
  if (!crewOn(s)) return undefined
  if (pending(s, steps)[0]?.part === 'warmup') return undefined
  for (const b of blocksInOrder(l, s)) {
    const n = nextRoles(b, s, (p, ex) => countOf(s, steps, p, ex))
    if (!n) continue
    return { blockId: b.id, ...n, work: workFor(b, n.roles, s), before: beforeTurn(b, n.roles, s, now) }
  }
  return undefined
}
const workFor = (b: Block, roles: Role[], s: SessionLog) => Math.max(...roles.filter(working).map((r) => setSeconds(liftsOf(b).find((x) => x.ex === r.ex)!, s)))
function beforeTurn(b: Block, roles: Role[], s: SessionLog, now: number): Turn['before'] {
  const move = moveSec(b, roles)
  let wait = 0
  for (const r of roles) if (working(r)) {
    const since = s.crew?.last?.[r.p.id]
    if (since !== undefined) wait = Math.max(wait, needRest(b, r.ex, s) - Math.max(0, now - since) / 1000)
  }
  return wait > move ? { kind: 'rest', sec: Math.ceil(wait) } : { kind: 'move', sec: move }
}

/** The whole rotation of one block from the start, with the waiting time before each turn. */
export function rotation(b: Block, s: SessionLog): Turn[] {
  if (!crewOn(s)) return []
  const done = new Map<string, number>(), key = (p: string, ex: number) => `${p}:${ex}`
  const last: Record<string, number> = {}
  const out: Turn[] = []
  let t = 0
  for (let guard = 0; guard < 500; guard++) {
    const n = nextRoles(b, s, (p, ex) => done.get(key(p, ex)) ?? 0)
    if (!n) break
    const before = out.length ? beforeTurn(b, n.roles, { ...s, crew: { ...s.crew, last } }, t * 1000) : { kind: 'move' as const, sec: 0 }
    const work = workFor(b, n.roles, s)
    t += before.sec + work
    for (const r of n.roles) if (working(r)) { done.set(key(r.p.id, r.ex), (done.get(key(r.p.id, r.ex)) ?? 0) + 1); last[r.p.id] = t * 1000 }
    out.push({ blockId: b.id, ...n, work, before })
  }
  return out
}
export const crewSeconds = (b: Block, s: SessionLog): number => rotation(b, s).reduce((n, x) => n + x.before.sec + x.work, 0)

/** A partner's weight: what they used last time, or the owner's as a first guess. */
export const partnerKg = (s: SessionLog, p: string, ex: number): number => s.crew?.kg[p]?.[s.exercises[ex].exId] ?? s.exercises[ex].target.kg
export const setPartnerKg = (s: SessionLog, p: string, exId: string, kg: number): SessionLog =>
  (s.crew ? { ...s, crew: { ...s.crew, kg: { ...s.crew.kg, [p]: { ...s.crew.kg[p], [exId]: kg } } } } : s)

/** Everyone finishes at the same time: log each person's set, then the clock for changing roles. */
export function finishTurn(s: SessionLog, l: Layout, steps: Step[], turn: Turn, now: number, o: { auto?: boolean; skipped?: boolean; mine?: { reps: number; kg: number } } = {}): SessionLog {
  if (!crewOn(s)) return s
  const { auto, skipped, mine } = o
  let next: SessionLog & { crew: Crew } = { ...s, pausedAt: undefined, pausedMs: (s.pausedMs ?? 0) + (s.pausedAt ? now - s.pausedAt : 0) }
  let step: string | undefined, owner: number | undefined
  const log = [...s.crew.log], last = { ...s.crew.last }
  for (const r of turn.roles) {
    if (!working(r)) continue
    const e = next.exercises[r.ex]
    if (r.p.id === ME) {
      const st = pending(next, steps).find((x) => x.kind === 'set' && x.ex === r.ex)
      if (skipped) { step = st?.id; if (step) next = { ...next, steps: { ...next.steps, [step]: 'skipped' } } }
      else {
        const p = nextSet(e)!
        next = { ...next, ...logSet(next, r.ex, mine ? { reps: mine.reps, kg: mine.kg } : { reps: p.reps, kg: p.kg }, now), crew: next.crew }
        if (auto) next = { ...next, exercises: next.exercises.map((x, i) => (i === r.ex ? { ...x, sets: x.sets.map((v, k) => (k === x.sets.length - 1 ? { ...v, auto: true } : v)) } : x)) }
        owner = r.ex
      }
    } else log.push({ p: r.p.id, ex: r.ex, reps: e.target.reps, kg: partnerKg(s, r.p.id, r.ex), at: now, ...(skipped ? { skipped: true } : {}) })
    if (!skipped) last[r.p.id] = now
  }
  next = { ...next, restEndsAt: undefined, clock: undefined, crew: { ...next.crew, log, last, turns: [...(s.crew.turns ?? []), { at: now, ...(step ? { step } : {}), ...(owner !== undefined ? { owner } : {}), ...(skipped ? { skipped } : {}) }].slice(-200) } }
  const after = currentTurn(next, l, steps, now)
  return after && !skipped ? { ...next, clock: startClock(after.before.kind, after.before.sec, now, 'turn') } : next
}
/** Back: undo the last turn for everyone. */
export function undoTurn(s: SessionLog): SessionLog {
  if (!crewOn(s)) return s
  const t = s.crew.turns?.at(-1)
  if (!t) return s
  let next: SessionLog = { ...s, clock: undefined, crew: { ...s.crew, turns: s.crew.turns!.slice(0, -1), log: s.crew.log.filter((x) => x.at !== t.at) } }
  if (t.owner !== undefined) next = undoSet(next, t.owner)
  if (t.step) { const m = { ...next.steps }; delete m[t.step]; next = { ...next, steps: m } }
  return next
}

/** The next name that is not taken yet. */
const freeId = (c: Crew) => { let n = 1; const used = new Set([...c.people.map((p) => p.id), ...c.log.map((x) => x.p)]); while (used.has(`p${n}`)) n++; return `p${n}` }
/** Someone left: their sets stay in the log, and the rotation closes up. */
export function leaveCrew(s: SessionLog, id: string): SessionLog {
  if (!s.crew || id === ME) return s
  const people = s.crew.people.filter((p) => p.id !== id)
  // the last partner was the spotter: from now on they should stop well before the limit
  const alone = people.length === 1 && s.start?.spot === 'spotter' ? { start: { ...s.start, spot: 'neither' as const } } : {}
  return { ...s, ...alone, clock: undefined, crew: { ...s.crew, people } }
}
/** Someone joined: they start with the round everyone is on, not from the beginning. */
export function joinCrew(s: SessionLog, l: Layout, steps: Step[], name: string, kg: Record<string, number> = {}, spot = s.start?.spot === 'spotter', owner = ''): SessionLog {
  const c: Crew = s.crew ?? { people: [{ id: ME, name: cleanName(owner) || 'You' }], spot, kg: {}, log: [] }
  if (c.people.length >= MAX_CREW) return s
  const id = freeId(c), withCrew = { ...s, crew: c }
  const credit: Record<number, number> = {}
  for (const b of l.blocks) {
    if (b.part !== 'workout') continue
    const items = liftsOf(b).map((x) => x.ex).filter((ex) => s.exercises[ex])
    const round = Math.min(...items.flatMap((ex) => c.people.map((p) => Math.min(countOf(withCrew, steps, p.id, ex), roundsOf(b, ex, s)))))
    if (Number.isFinite(round) && round > 0) for (const ex of items) credit[ex] = round
  }
  return { ...s, clock: undefined, crew: { ...c, people: [...c.people, { id, name: cleanPartner(name, c.people.length) }], kg: { ...c.kg, [id]: kg }, credit: { ...c.credit, [id]: credit } } }
}
const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, 20)
export const cleanPartner = (name: string, n: number): string => cleanName(name) || `Partner ${n}`

/** The crew picked on the start screen. */
export const newCrew = (owner: string, names: string[], spot: boolean, saved: Record<string, Record<string, number>>): Crew => {
  const people = [{ id: ME, name: cleanName(owner) || 'You' }, ...names.slice(0, MAX_CREW - 1).map((n, i) => ({ id: `p${i + 1}`, name: cleanPartner(n, i + 1) }))]
  return { people, spot, kg: Object.fromEntries(people.slice(1).map((p) => [p.id, savedKg(saved, p.name)])), log: [] }
}
export const savedKg = (saved: Record<string, Record<string, number>>, name: string): Record<string, number> => (Object.hasOwn(saved, name) ? saved[name] : {})
/** The weights each named partner used today, to start from next time. */
export function partnerWeights(s: SessionLog): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {}
  for (const p of s.crew?.people ?? []) {
    if (p.id === ME || /^Partner \d$/.test(p.name)) continue
    const used = Object.fromEntries((s.crew?.log ?? []).filter((x) => x.p === p.id && !x.skipped && s.exercises[x.ex]).map((x) => [s.exercises[x.ex].exId, x.kg]))
    out[p.name] = { ...s.crew?.kg[p.id], ...used }
  }
  return out
}

/** Read out loud and shown on screen: "Dan: bench press. Sam: triceps pushdown. Alex: spot Dan." */
export function sayTurn(s: SessionLog, t: Turn): string {
  return t.roles.map((r) => `${r.p.name}: ${r.kind === 'rest' ? 'rest' : r.kind === 'spot' ? `spot ${r.for}` : getExercise(s.exercises[r.ex!].exId).name}`).join('. ') + '.'
}
