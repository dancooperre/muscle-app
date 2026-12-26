import { describe, expect, it } from 'vitest'
import { ABS, ABS_MOVES } from '../data/abs'
import { absList, absSteps, movesOf, stepsTime } from './abs'
import { ABS_VIEWS, groupAbs, mainPart, partsText, type AbsView } from './absgroups'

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
  it('says what a workout works', () => {
    expect(partsText(by('sides').moves)).toBe('Side abs, deep core')
    expect(partsText(by('basics').moves)).toBe('Whole core')
    expect(partsText([])).toBe('')
  })
})
