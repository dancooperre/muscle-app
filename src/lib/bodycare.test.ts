import { describe, expect, it } from 'vitest'
import { SPORTS } from '../data/sports'
import { FOR_SPORT } from '../data/tests'
import { eatEnough, inWordsOf } from './bodycare'
import { extrasFor, foodFor, type Phase } from './season'
import { cleanSport, findSports, knownAs, sportText } from './sportplan'
import { readResult, showResult, testsFor } from './results'
import { testOf } from '../data/tests'
import type { Profile } from './types'

const p = (id: string, pos: string, more: Partial<Profile> = {}) => ({ sex: 'female', age: 15, weightKg: 55, heightCm: 163, level: 'beginner', goal: 'lean', focus: 'both', ...more, sport: { id, pos, on: true } }) as Profile
const ids = (x: Profile, ph: Phase = 'off') => extrasFor(x, ph, { units: 'imperial' }).map((e) => e.id)
const each = (f: (s: (typeof SPORTS)[number], x: (typeof SPORTS)[number]['positions'][number]) => void) => SPORTS.forEach((s) => s.positions.forEach((x) => f(s, x)))

describe('care for what a position asks of a body', () => {
  it('shows the right cards for every position, in every part of the year', () => {
    each((s, x) => { for (const ph of ['off', 'pre', 'in'] as Phase[]) {
      const got = ids(p(s.id, x.id), ph)
      expect(got.includes('wrist'), `${s.id} ${x.id}`).toBe(!!x.hands); expect(got.includes('finger')).toBe(!!x.grips); expect(got.includes('flex')).toBe(!!(x.bends || x.kicks))
      expect(new Set(got).size).toBe(got.length)
    } })
  })
  it('never shows a weight or calories under 18, for any sport', () => {
    each((s, x) => { for (const age of [13, 15]) for (const ph of ['off', 'pre', 'in'] as Phase[]) {
      const q = p(s.id, x.id, { age }), text = [...extrasFor(q, ph, { units: 'imperial' }).flatMap((e) => [e.how, e.why ?? '']), ...foodFor(q, ph, false)].join(' ')
      expect(text, `${s.id} ${x.id}`).not.toMatch(/kcal|\d+ ?(lb|kg|pounds)\b|lose weight|thinner|leaner/i)
    } })
  })
  it('says eat enough first in sports judged on looks, and sore spots come first', () => {
    for (const s of SPORTS.filter((x) => x.looks)) expect(foodFor(p(s.id, s.positions[0].id), 'in', false)[0]).toBe(eatEnough({ sex: 'female', age: 15 }))
    expect(eatEnough({ sex: 'male', age: 30 })).not.toMatch(/period/); expect(eatEnough({ age: 15 })).toMatch(/parent/)
    const hurt = extrasFor(p('gymnastics', SPORTS.find((s) => s.id === 'gymnastics')!.positions[0].id, { injuries: ['wrist', 'lower back'] }), 'off', { units: 'metric' })
    expect(hurt.find((e) => e.id === 'wrist')!.how).toMatch(/Stay off your hands/); expect(hurt.find((e) => e.id === 'flex')!.how).toMatch(/leave out backbends/)
  })
  it('keeps growing climbers off the campus board', () => {
    const c = SPORTS.find((s) => s.id === 'climbing')!.positions[0].id, how = (age: number) => extrasFor(p('climbing', c, { age }), 'off', { units: 'metric' }).find((e) => e.id === 'finger')!.how
    expect(how(17)).toMatch(/no campus board/); expect(how(25)).not.toMatch(/Under 18/)
  })
  it('uses the word of the sport', () => {
    const s = (id: string) => SPORTS.find((x) => x.id === id)!
    expect(inWordsOf(s('tennis'), 'two games, one game')).toBe('two matches, one match'); expect(inWordsOf(s('football'), 'a game')).toBe('a game')
    expect(foodFor(p('swimming', 'short'), 'in', false).join(' ')).not.toMatch(/\bgames?\b/)
  })
})

describe('finding a sport', () => {
  it('by name, by another word and by position', () => {
    expect(findSports('cheer')[0].sport.id).toBe('cheerleading'); expect(findSports('ballet')[0].sport.id).toBe('dance')
    expect(findSports('point gu')[0]).toMatchObject({ sport: { id: 'basketball' }, by: 'Point guard' })
    expect(findSports('flyer').map((x) => x.sport.id)).toContain('cheerleading'); expect(findSports('BMX')[0].sport.id).toBe('cycling')
    expect(findSports('  ')).toEqual([]); expect(findSports('quidditch')).toEqual([])
    for (const s of SPORTS) if (!s.old && s.id !== 'other') { expect(findSports(s.label)[0].sport.id, s.label).toBe(s.id); for (const w of s.also ?? []) expect(findSports(w).map((x) => x.sport.id), w).toContain(s.id) }
    expect(findSports('racket').every((x) => !x.sport.old)).toBe(true); expect(knownAs('gymnastics')!.id).toBe('gymnastics')
  })
  it('keeps every old choice working', () => {
    for (const [id, pos] of [['cheer', 'fly'], ['cheer', 'base'], ['football', 'lb'], ['football', 'k'], ['basketball', 'guard'], ['track', 'throw'], ['triathlon', 'tri'], ['rugby', 'front']]) { expect(cleanSport({ id, pos, on: true }), `${id} ${pos}`).toMatchObject({ id, pos }); expect(sportText({ id, pos, on: true })).toBeTruthy() }
    expect(sportText({ id: 'boxing', pos: SPORTS.find((s) => s.id === 'boxing')!.positions.find((x) => x.label === 'MMA')!.id, on: true })).toMatch(/MMA$/)
  })
  it('every position has at least 2 tests, and every test belongs to a real one', () => {
    each((s, x) => expect(testsFor({ id: s.id, pos: x.id, on: true }, {}).length, `${s.id} ${x.id}`).toBeGreaterThan(1))
    for (const k of Object.keys(FOR_SPORT)) { const [id, pos] = k.split(':'), s = SPORTS.find((y) => y.id === id); expect(s, k).toBeDefined(); if (pos) expect(s!.positions.some((y) => y.id === pos || y.like === pos), k).toBe(true) }
  })
  it('counts clean reps in whole numbers', () => {
    const t = testOf('pullups'); expect(readResult(t, '0', 'imperial')).toBe(0); expect(readResult(t, '7', 'metric')).toBe(7); expect(readResult(t, '7.5', 'metric')).toBeUndefined(); expect(showResult(t, 7, 'metric')).toMatch(/^7/)
  })
})
