import { describe as d, expect, it } from 'vitest'
import { steps } from '../data/quiz'
import { describe, isAnswered, nextUnanswered, sectionOf } from './answers'

const get = (id: string) => steps.find((s) => s.id === id)!

d('answers', () => {
  it('every step belongs to a named section', () => {
    for (const s of steps) expect(sectionOf(s.id)).not.toBe('Setup')
  })
  it('describes numbers in the chosen units', () => {
    expect(describe(get('weight'), { weightKg: 70 }, 'metric')).toBe('70 kg')
    expect(describe(get('weight'), { weightKg: 70 }, 'imperial')).toBe('154.3 lb')
    expect(describe(get('height'), { heightCm: 180 }, 'imperial')).toContain('5')
    expect(describe(get('age'), { age: 30 }, 'metric')).toBe('30 years')
  })
  it('describes choices, booleans and lists', () => {
    expect(describe(get('goal'), { goal: 'hard' }, 'metric')).toBe('Gain weight')
    expect(describe(get('diet'), { dairyFree: true }, 'metric')).toBe('Yes, dairy-free')
    expect(describe(get('remindMethods'), { remindMethods: ['push', 'inapp'] }, 'metric')).toBe('Phone notifications, In app')
    expect(describe(get('injuries'), { injuries: [] }, 'metric')).toBe('None')
    expect(describe(get('available'), { availableDays: [0, 2] }, 'metric')).toBe('Mon, Wed')
  })
  it('shows plates in the right unit', () => {
    expect(describe(get('plates'), { platesKg: [1.25, 5] }, 'metric')).toBe('1.25, 5 kg')
  })
  it('flags unanswered questions', () => {
    expect(describe(get('sex'), {}, 'metric')).toBe('Not answered')
    expect(isAnswered(get('units'), {}, false)).toBe(false)
    expect(isAnswered(get('units'), {}, true)).toBe(true)
    expect(isAnswered(get('age'), { age: 20 }, true)).toBe(true)
  })
  it('finds the next unanswered visible step', () => {
    const vis = [get('sex'), get('age'), get('goal')]
    expect(nextUnanswered(vis, 0, { sex: 'male', age: 20 }, true)).toBe(2)
    expect(nextUnanswered(vis, 0, { sex: 'male', age: 20, goal: 'lean' }, true)).toBe(-1)
  })
})
