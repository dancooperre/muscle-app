import type { SourceKey } from './seasonsources'
import type { Need } from './sports'

/**
 * Tests people already did for their sport, or can do on a field. To add one, add a line here. results.test.ts checks every line.
 * `usual` is what players of a position ran or jumped in a study. No study we could read means no number, never a guess.
 */
export type TestId = 'dash40' | 'dash60' | 'sprint10' | 'shuttle' | 'vertical' | 'broad' | 'mile' | 'yoyo'
export type TestUnit = 'sec' | 'time' | 'cm' | 'm'
export interface SportTest {
  id: TestId; label: string; unit: TestUnit; /** smaller is better */ low?: boolean
  need: Extract<Need, 'speed' | 'power' | 'stamina'>
  /** in the unit it is saved in */ range: [number, number]
  how: string
  /** a stopwatch and an electronic timer can not be compared for this test unless we know the difference */
  timed?: boolean
}
export const TESTS: SportTest[] = [
  { id: 'dash40', label: '40-yard dash', unit: 'sec', low: true, need: 'speed', range: [4, 12], timed: true, how: 'Start still, sprint 40 yards in a straight line. Take your best of 2 or 3, with full rest.' },
  { id: 'dash60', label: '60-yard dash', unit: 'sec', low: true, need: 'speed', range: [5.8, 16], timed: true, how: 'The baseball sprint: 60 yards from a standing start. Best of 2.' },
  { id: 'sprint10', label: '10-meter sprint', unit: 'sec', low: true, need: 'speed', range: [1.4, 4], timed: true, how: 'Your first steps: 10 meters from a standing start. It is so short that you need an electronic timer.' },
  { id: 'shuttle', label: '5-10-5 shuttle', unit: 'sec', low: true, need: 'speed', range: [3.7, 10], timed: true, how: 'Run 5 yards to one side, 10 yards back, then 5 yards to the middle. Touch each line.' },
  { id: 'vertical', label: 'Vertical jump', unit: 'cm', need: 'power', range: [5, 130], how: 'Reach up flat-footed next to a wall and mark it. Jump, touch as high as you can, and measure between the marks.' },
  { id: 'broad', label: 'Broad jump', unit: 'cm', need: 'power', range: [40, 400], how: 'Jump forward from two feet and land still. Measure from the start line to your heels.' },
  { id: 'mile', label: 'Mile run', unit: 'time', low: true, need: 'stamina', range: [220, 1500], how: 'Four laps of a normal track. Start at a pace you can hold.' },
  { id: 'yoyo', label: 'Yo-Yo test, level 1', unit: 'm', need: 'stamina', range: [40, 4000], how: 'Runs of 2 times 20 meters to a beep, with 10 seconds of rest. Write down the meters you ran in total.' },
]
export const testOf = (id: TestId): SportTest => TESTS.find((t) => t.id === id)!

/** The tests that say most about a sport, first. */
export const FOR_SPORT: Record<string, TestId[]> = {
  football: ['dash40', 'shuttle', 'vertical', 'broad'], soccer: ['sprint10', 'yoyo', 'dash40', 'shuttle'], basketball: ['vertical', 'shuttle', 'dash40'],
  baseball: ['dash60', 'broad', 'shuttle'], hockey: ['broad', 'vertical', 'dash40'], volleyball: ['vertical', 'broad', 'shuttle'], rugby: ['dash40', 'broad', 'yoyo'],
  track: ['dash40', 'broad', 'mile'], swimming: ['broad', 'vertical'], combat: ['broad', 'vertical', 'mile'], racket: ['shuttle', 'vertical', 'mile'], other: ['dash40', 'vertical', 'mile'],
}

export interface Usual { v: number; who: string; from: SourceKey }
const C = 'college football players of about 20 years old', Y = '15 and 16 year old players in the top Czech youth league'
const fb = (dash40: number, shuttle: number, vertical: number, broad: number) => ({ dash40, shuttle, vertical, broad })
const line = fb(5.4, 4.97, 58, 235)
const FOOTBALL: Record<string, Partial<Record<TestId, number>>> = { rb: fb(4.99, 4.75, 62, 250), wr: fb(4.81, 4.47, 78, 287), db: fb(4.96, 4.63, 71, 258), lb: fb(4.98, 4.49, 71, 257), ol: line, dl: line }
const soc = (sprint10: number, yoyo: number) => ({ sprint10, yoyo })
const SOCCER: Record<string, Partial<Record<TestId, number>>> = { gk: soc(1.9, 1815), fb: soc(1.88, 2276), cb: soc(1.85, 2220), w: soc(1.89, 2229), cm: soc(1.9, 2232), st: soc(1.9, 2236) }
/** Averages of men and boys only: those are the players who were tested. */
export function usualFor(sport: string, pos: string, id: TestId): Usual | undefined {
  const f = sport === 'football' ? FOOTBALL[pos]?.[id] : undefined, s = sport === 'soccer' ? SOCCER[pos]?.[id] : undefined
  return f !== undefined ? { v: f, who: C, from: 'lockie' } : s !== undefined ? { v: s, who: Y, from: 'bujnovsky' } : undefined
}
