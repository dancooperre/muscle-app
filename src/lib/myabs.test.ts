import { describe, expect, it } from 'vitest'
import { ABS, ABS_MOVES, type AbsTag } from '../data/abs'
import { getExercise } from '../data/exercises'
import { ROUNDS, absSteps } from './abs'
import { MOST_MOVES, absCaution, absNameTaken, absTouched, addMoves, cleanAbsDraft, cleanMyAbs, moveBy, movesToPick, ownMoves, saveAbs, swapMove, type MyAbs } from './myabs'
import { usable } from './program'
import { sanitizeState } from './sanitize'

const body = { equipment: [], gear: [], injuries: [] as string[] }
const one: MyAbs = { id: 'a', name: 'Morning', moves: ['plank', 'crunch'], at: 5 }

describe('plenty to pick from', () => {
  it('has many workouts, no two the same, and some of every kind at an easy and a harder level', () => {
    expect(ABS.length).toBeGreaterThanOrEqual(30)
    expect(new Set(ABS.map((w) => w.id)).size).toBe(ABS.length)
    expect(new Set(ABS.map((w) => w.name)).size).toBe(ABS.length)
    expect(new Set(ABS.map((w) => [...w.moves].sort().join())).size).toBe(ABS.length)
    for (const t of ['mix', 'standing', 'planks', 'lower', 'sides', 'calm'] as AbsTag[]) expect(ABS.filter((w) => w.tag === t).length, t).toBeGreaterThanOrEqual(2)
    expect(ABS.every((w) => w.tag)).toBe(true)
    for (const id of Object.keys(ABS_MOVES)) expect(getExercise(id).steps.length, id).toBeGreaterThanOrEqual(3)
  })
  it('uses every new move at least once or offers it as a swap', () => {
    for (const id of Object.keys(ABS_MOVES)) expect(movesToPick({ age: 30 }, 3, body), id).toContain(id)
  })
  it('a standing workout stays standing for a new lifter and with sore wrists', () => {
    for (const w of ABS.filter((x) => x.tag === 'standing')) for (const id of w.moves) expect(/stand/i.test(getExercise(id).steps.join(' ')), id).toBe(true)
  })
})

describe('changing one', () => {
  it('swaps, adds, moves and never has a move twice or too many', () => {
    expect(swapMove(['plank', 'crunch'], 0, 'v-up')).toEqual(['v-up', 'crunch'])
    expect(swapMove(['plank', 'crunch'], 0, 'crunch')).toEqual(['plank', 'crunch'])
    expect(addMoves(['plank'], ['plank', 'v-up'])).toEqual(['plank', 'v-up'])
    expect(addMoves([], Object.keys(ABS_MOVES))).toHaveLength(MOST_MOVES)
    expect(moveBy(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
    expect(moveBy(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
  })
  it('offers the closest moves first, and sore ones last', () => {
    const l = movesToPick({ age: 30 }, 3, { ...body, injuries: ['wrist'] }, 'spider-plank')
    expect(ABS_MOVES[l[0]].kind).toBe('side'); expect(l).not.toContain('spider-plank')
    expect(movesToPick({ age: 30 }, 2, body, 'standing-knee-press').slice(0, 4).every((id) => /^Stand/.test(getExercise(id).steps[0]))).toBe(true)
    const firstSore = l.findIndex((id) => !usable(getExercise(id), { ...body, injuries: ['wrist'] }))
    expect(l.slice(firstSore).every((id) => absCaution(id, { ...body, injuries: ['wrist'] }))).toBe(true)
  })
  it('under 14 never gets the hard moves, and grown-ups keep exactly what they picked', () => {
    expect(movesToPick({ age: 12 }, 1, body).every((id) => ABS_MOVES[id].hard < 3)).toBe(true)
    expect(ownMoves(['v-up', 'plank'], { age: 12 })).toEqual(['single-leg-v-up', 'plank'])
    expect(ownMoves(['v-up', 'plank', 'nope'], { age: 15 })).toEqual(['v-up', 'plank'])
  })
  it('knows if there is something to lose', () => {
    expect(absTouched({ base: 'Classic abs', name: '', moves: ['plank'], was: ['plank'] }, [])).toBe(false)
    expect(absTouched({ name: '', moves: ['plank'], was: [] }, [])).toBe(true)
    expect(absTouched({ id: 'a', name: 'Morning', moves: one.moves, was: one.moves }, [one])).toBe(false)
    expect(absTouched({ id: 'a', name: 'Evening', moves: one.moves, was: one.moves }, [one])).toBe(true)
  })
  it('still runs 3 rounds of every move', () => {
    const s = absSteps(['standing-bicycle', 'side-plank-dip'], 2)
    for (let r = 1; r <= ROUNDS; r++) expect(s.filter((x) => x.round === r).map((x) => x.id)).toEqual(['standing-bicycle', 'side-plank-dip', 'side-plank-dip'])
  })
})

describe('saving', () => {
  it('makes a new one, changes the same one later, and uses a name once', () => {
    const l = saveAbs([one], { name: ' Garage ', moves: ['v-up'], was: [] }, 9, 'b')
    expect(l.map((w) => w.name)).toEqual(['Garage', 'Morning'])
    expect(saveAbs(l, { id: 'a', name: 'Dawn', moves: ['plank'], was: [] }, 10)).toEqual([l[0], { id: 'a', name: 'Dawn', moves: ['plank'], at: 10 }])
    expect(absNameTaken(l, 'garage')).toBe(true); expect(absNameTaken(l, 'Garage', 'b')).toBe(false)
  })
  it('survives a reload and a backup, and damaged ones are dropped', () => {
    const d = { id: 'a', base: 'Classic abs', name: 'x', moves: ['plank'], was: ['crunch'] }
    expect(cleanMyAbs(JSON.parse(JSON.stringify([one])))).toEqual([one]); expect(cleanAbsDraft(JSON.parse(JSON.stringify(d)))).toEqual(d)
    expect(cleanMyAbs([one, one, { ...one, id: 'b', moves: ['nope'] }, { id: 'c', name: '', moves: ['plank'] }, 4])).toEqual([one])
    expect(cleanMyAbs('x')).toEqual([]); expect(cleanAbsDraft(3)).toBeUndefined()
    const s = sanitizeState({ profile: {}, myAbs: [one], absDraft: 'no' })
    expect(s).toMatchObject({ myAbs: [one] }); expect(s).not.toHaveProperty('absDraft')
  })
})
