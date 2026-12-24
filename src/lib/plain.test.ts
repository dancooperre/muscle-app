import { describe, expect, it } from 'vitest'
import { inWords } from './plain'

describe('words instead of numbers', () => {
  it('takes calories and grams out of plan notes and offers', () => {
    expect(inWords('You felt Spent on Monday: moved that workout to Tuesday, and +200 kcal and +10 g protein on Monday.')).toBe('You felt Spent on Monday: moved that workout to Tuesday, and a little more food on Monday.')
    expect(inWords("+150 kcal a day this week, from last week's activity logs.")).toBe("A little more food every day this week, from last week's activity logs.")
    expect(inWords('150 more calories a day')).toBe('A little more food every day'); expect(inWords('150 fewer calories a day')).toBe('A little less food every day')
    expect(inWords("You moved Monday's workout to Tuesday.")).toBe("You moved Monday's workout to Tuesday.")
  })
})
