import { describe, expect, it } from 'vitest'
import { ABS, ABS_MOVES } from '../data/abs'
import { absList, absSteps, movesOf, stepsTime } from './abs'
import { ABS_VIEWS, filterAbs, groupAbs, groupsIn, showAbs, mainPart, partsText, type AbsView } from './absgroups'

const body = { equipment: [], gear: [], injuries: [] as string[] }
const by = (id: string) => ABS.find((w) => w.id === id)!

describe('groups of ab workouts', () => {
  it('every workout is in exactly one group of every view, at every level', () => {
    for (const hard of [1, 2, 3] as const) for (const view of Object.keys(ABS_VIEWS) as AbsView[]) {
      const list = absList(3, hard, body), g = groupAbs(list, view, (w) => stepsTime(absSteps(movesOf(w, hard, body), hard)))
      expect(g.flatMap((x) => x.list.map((w) => w.id)).sort()).toEqual(list.map((w) => w.id).sort())
    }
  })
  it('every part has workouts, and the names say the same', () => {
    expect(groupAbs(ABS, 'part', () => 0)).toHaveLength(6)
    for (const w of ABS) { if (w.tag === 'lower') expect(mainPart(w), w.id).toBe('legs'); if (w.tag === 'sides') expect(mainPart(w), w.id).toBe('side') }
  })
  it('the hardest are together, and so are the longest', () => {
    expect(groupAbs(ABS, 'level', () => 0).map((g) => g.name)).toEqual(['Beginner', 'Easy', 'Intermediate', 'Hard', 'Expert', 'Challenge'])
    const tough = (w: (typeof ABS)[number]) => w.moves.filter((m) => ABS_MOVES[m].hard === 3).length / w.moves.length
    for (const w of ABS) { expect({ 1: [1, 2], 2: [2, 3, 4], 3: [4, 5, 6] }[w.hard], w.id).toContain(w.level); if (w.level === 6) expect(tough(w), w.id).toBeGreaterThan(0.7); if (w.level < 4) expect(tough(w), w.id).toBe(0) }
    expect(groupAbs([by('three'), by('nine')], 'long', (w) => (w.id === 'nine' ? 22 : 9) * 60).map((g) => [g.id, g.list[0].id])).toEqual([['short', 'three'], ['long', 'nine']])
  })
  it('every body part has at least two workouts at every level', () => {
    for (const part of groupsIn('part')) for (const level of groupsIn('level')) expect(filterAbs(ABS, { part: part.id, level: level.id }).length, `${part.name}, ${level.name}`).toBeGreaterThanOrEqual(2)
  })
  it('a part and a level together show only those, and one alone shows all of it', () => {
    const show = (f: Parameters<typeof filterAbs>[1], sort: Parameters<typeof showAbs>[2] = 'easy') => showAbs(ABS, f, sort, (w) => w.moves.length * 60)
    const both = show({ part: 'whole', level: '6' })
    expect(both).toHaveLength(1); for (const w of both[0].list) { expect(w.level).toBe(6); expect(mainPart(w)).toBe('whole') }
    expect(show({ level: '1' }).map((g) => g.id)).toEqual(['whole', 'curl', 'legs', 'side', 'brace', 'back'])
    expect(show({ level: '1' }).flatMap((g) => g.list)).toHaveLength(ABS.filter((w) => w.level === 1).length)
    expect(show({ part: 'whole' }).map((g) => g.id)).toEqual(['1', '2', '3', '4', '5', '6'])
    expect(show({ part: 'whole' }, 'hard').map((g) => g.id)).toEqual(['6', '5', '4', '3', '2', '1'])
    for (const g of show({})) expect(g.list.map((w) => w.level)).toEqual(g.list.map((w) => w.level).sort())
    const long = show({}, 'long').flatMap((g) => g.list.map((w) => w.moves.length)); expect(long).toEqual([...long].sort((a, b) => b - a)); expect(long).toHaveLength(ABS.length)
  })
  it('says what a workout works', () => {
    expect(partsText(['v-up', 'plank', 'side-plank', 'bird-dog'], 'curl')).toBe('Upper abs, and a bit of everything')
    expect(partsText(by('sides').moves)).toBe('Side abs, deep core')
    expect(partsText(by('basics').moves)).toBe('Whole core')
    expect(partsText([])).toBe('')
  })
})
