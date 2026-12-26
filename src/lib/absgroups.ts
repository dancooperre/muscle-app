import { ABS_MOVES, LEVEL_NAME, type AbsKind, type AbsWorkout } from '../data/abs'

/**
 * Finding an ab workout (Dan, December 26, 2026): each one says what parts it works, and all of them can be put together by
 * part, by level, by how long they take or by style. Every workout is in exactly one group of each view. People pick a part, a
 * level and a style together (`filterAbs`), and what they see is sorted by how difficult it is or how long it takes.
 */
export const PART_NAME: Record<AbsKind, string> = { curl: 'Upper abs', legs: 'Lower abs', side: 'Side abs', brace: 'Deep core', back: 'Lower back and glutes' }
export type AbsPart = AbsKind | 'whole'
const ORDER = Object.keys(PART_NAME) as AbsKind[]

/** The parts these moves work, the most trained first. */
export function partsOf(moves: readonly string[]): AbsKind[] {
  const n = (k: AbsKind) => moves.filter((id) => ABS_MOVES[id]?.kind === k).length
  return ORDER.filter(n).sort((a, b) => n(b) - n(a))
}
/** The line under the name: "Side abs, deep core". `main` is the part it is filed under, and goes first. Four parts or more is the whole core. */
export function partsText(moves: readonly string[], main?: AbsPart): string {
  const l = partsOf(moves)
  if (main && main !== 'whole' && l.includes(main)) l.sort((a, b) => Number(b === main) - Number(a === main))
  if (l.length > 3) return main && main !== 'whole' ? `${PART_NAME[main]}, and a bit of everything` : 'Whole core'
  return l.map((k, i) => (i ? PART_NAME[k].toLowerCase() : PART_NAME[k])).join(', ')
}
/** The part that gets at least half of the moves. Without one it is for the whole core. */
export function mainPart(w: Pick<AbsWorkout, 'moves' | 'part'>): AbsPart {
  if (w.part) return w.part
  const top = partsOf(w.moves)[0]
  return top && w.moves.filter((id) => ABS_MOVES[id].kind === top).length * 2 >= w.moves.length ? top : 'whole'
}

export const ABS_VIEWS = { part: 'Body part', level: 'Level', long: 'How long', style: 'Style' } as const
export type AbsView = keyof typeof ABS_VIEWS
interface Group { id: string; name: string; hint: string }
const GROUPS: Record<AbsView, Group[]> = {
  part: [
    { id: 'whole', name: 'Whole core', hint: 'Your full core: a bit of everything in one workout.' },
    { id: 'curl', name: 'Upper abs', hint: 'Crunches and V-ups. You feel these at the top.' },
    { id: 'legs', name: 'Lower abs', hint: 'Your legs move. You feel these below your belly button.' },
    { id: 'side', name: 'Side abs', hint: 'Twists, side planks and side bends.' },
    { id: 'brace', name: 'Deep core', hint: 'Planks and holds that keep you steady.' },
    { id: 'back', name: 'Lower back and glutes', hint: 'The back half of your core.' },
  ],
  level: [
    { id: '1', name: LEVEL_NAME[1], hint: 'Never trained your abs? Start here.' },
    { id: '2', name: LEVEL_NAME[2], hint: 'One step up, with moves you learn quickly.' },
    { id: '3', name: LEVEL_NAME[3], hint: 'For when the easy ones feel easy.' },
    { id: '4', name: LEVEL_NAME[4], hint: 'Harder moves, or more of them.' },
    { id: '5', name: LEVEL_NAME[5], hint: 'Long and tough. Know the hard ones first.' },
    { id: '6', name: LEVEL_NAME[6], hint: 'The toughest ones we have. Stop when your form slips.' },
  ],
  long: [
    { id: 'short', name: 'Short', hint: '12 minutes or less.' },
    { id: 'medium', name: 'Medium', hint: '13 to 16 minutes.' },
    { id: 'long', name: 'Long', hint: '17 minutes or more.' },
  ],
  style: [
    { id: 'mix', name: 'Crunches and mixes', hint: 'Crunches, kicks and holds on the floor.' },
    { id: 'planks', name: 'Planks', hint: 'High, low, side and moving planks.' },
    { id: 'standing', name: 'Standing', hint: 'No floor and no mat.' },
    { id: 'calm', name: 'Slow and calm', hint: 'Quiet moves, also good for a tired day.' },
  ],
}
const idIn: Record<AbsView, (w: AbsWorkout, secs: number) => string> = {
  part: mainPart,
  level: (w) => String(w.level),
  long: (_, secs) => { const m = Math.round(secs / 60); return m <= 12 ? 'short' : m <= 16 ? 'medium' : 'long' },
  style: (w) => (w.tag === 'planks' || w.tag === 'standing' || w.tag === 'calm' ? w.tag : 'mix'),
}
/** All workouts in groups, without the empty ones. `secs` is how long one takes for this person. */
export function groupAbs(list: readonly AbsWorkout[], view: AbsView, secs: (w: AbsWorkout) => number): (Group & { list: AbsWorkout[] })[] {
  return GROUPS[view].map((g) => ({ ...g, list: list.filter((w) => idIn[view](w, secs(w)) === g.id) })).filter((g) => g.list.length)
}

/** What they picked. Nothing picked means all of them. */
export type AbsFilter = Partial<Record<'part' | 'level' | 'style', string>>
export const groupsIn = (view: AbsView): readonly Group[] => GROUPS[view]
/** The workouts that are in every group they picked: "Whole core" and "Challenge" together shows only those. */
export const filterAbs = (list: readonly AbsWorkout[], f: AbsFilter): AbsWorkout[] =>
  list.filter((w) => (['part', 'level', 'style'] as const).every((v) => !f[v] || idIn[v](w, 0) === f[v]))

export const ABS_SORTS = { easy: 'Easiest first', hard: 'Hardest first', short: 'Shortest first', long: 'Longest first' } as const
export type AbsSort = keyof typeof ABS_SORTS
/** What the page shows: picked, sorted, and under headings that say something new. A part shows its levels, a level shows its parts. */
export function showAbs(list: readonly AbsWorkout[], f: AbsFilter, sort: AbsSort, secs: (w: AbsWorkout) => number): (Group & { list: AbsWorkout[] })[] {
  const time = sort === 'short' || sort === 'long', way = sort === 'hard' || sort === 'long' ? -1 : 1
  const sorted = filterAbs(list, f).sort((a, b) => way * (time ? secs(a) - secs(b) : a.level - b.level || secs(a) - secs(b)))
  const view: AbsView = time ? 'long' : f.part ? 'level' : 'part', groups = groupAbs(sorted, view, secs)
  return way < 0 && view !== 'part' ? groups.reverse() : groups
}
