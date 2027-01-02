import { expect, it } from 'vitest'
import { muscleAt } from './BodyPick'

it('a tap on the body finds the muscle, also on the mirrored side and just next to a small one', () => {
  expect(muscleAt('front', 82, 100)).toBe('chest')
  expect(muscleAt('front', 118, 100)).toBe('chest')
  expect(muscleAt('front', 40, 130)).toBe('biceps')
  expect(muscleAt('back', 40, 130)).toBe('triceps')
  expect(muscleAt('back', 120, 210)).toBe('glutes')
  expect(muscleAt('back', 100, 250)).toBe('hamstrings')
})
it('a tap next to the body does nothing', () => expect(muscleAt('front', 0, 300)).toBeUndefined())
