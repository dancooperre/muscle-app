import { describe, expect, it } from 'vitest'
import { effectiveMethods, fillTemplate, kindsFor, migrateRemindStyle, normalizeMethods, reminderChannels, reminderText, TEMPLATES, toggleExclusive, toggleMethod, planIcs } from './reminders'
import { cleanName, firstName, greet } from './name'
import { migrateState } from './migrate'
import type { RemindMethod } from './types'

describe('Off is exclusive', () => {
  it('picking Off clears everything else', () => expect(toggleMethod(['push', 'calendar'], 'off')).toEqual(['off']))
  it('picking Off again unselects it', () => expect(toggleMethod(['off'], 'off')).toEqual([]))
  it('picking any option unchecks Off', () => {
    expect(toggleMethod(['off'], 'push')).toEqual(['push'])
    expect(toggleMethod(['off'], 'other')).toEqual(['other'])
  })
  it('you can combine every non-Off option', () => {
    let m: RemindMethod[] = []
    for (const x of ['push', 'calendar', 'inapp', 'other'] as RemindMethod[]) m = toggleMethod(m, x)
    expect(m).toEqual(['push', 'calendar', 'inapp', 'other'])
  })
  it('unticking an option removes just that one', () => expect(toggleMethod(['push', 'inapp'], 'push')).toEqual(['inapp']))
  it('Off can never end up with anything, for any sequence of taps', () => {
    const all: RemindMethod[] = ['push', 'calendar', 'inapp', 'other', 'off']
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (let c = 0; c < 5; c++) {
      const m = [all[a], all[b], all[c]].reduce<RemindMethod[]>((cur, x) => toggleMethod(cur, x), [])
      expect(m.includes('off') ? m.length === 1 : true).toBe(true)
    }
  })
  it('generic helper works for any exclusive value', () => expect(toggleExclusive(['a', 'b'], 'none', 'none')).toEqual(['none']))
  it('normalize repairs a bad saved combination', () => expect(normalizeMethods(['push', 'off'])).toEqual(['off']))
  it('migrates the old single choice', () => {
    expect(migrateRemindStyle('inapp')).toEqual(['inapp'])
    expect(migrateRemindStyle(undefined)).toEqual([])
  })
})

describe('reminder setup uses every chosen option', () => {
  const caps = { push: true, standalone: true, phone: 'android' as const }
  it('one channel per chosen option, none for Off', () => {
    expect(reminderChannels(['push', 'calendar', 'inapp', 'other'], caps, true).map((c) => c.id)).toEqual(['push', 'calendar', 'inapp', 'other'])
    expect(reminderChannels(['off'], caps, false)).toEqual([])
  })
  it('push falls back to calendar alerts when unsupported', () => {
    expect(reminderChannels(['push'], { ...caps, push: false }, false)[0].status).toBe('unsupported')
    expect(effectiveMethods(['push', 'inapp'], { ...caps, push: false })).toEqual(['inapp', 'calendar'])
    expect(effectiveMethods(['push', 'calendar'], { ...caps, push: false })).toEqual(['calendar'])
  })
  it('every choice on every phone ends in reminders that work there, or says why not', () => {
    const all = ['push', 'calendar', 'inapp', 'other'] as const
    for (const phone of ['iphone', 'android', 'other'] as const) for (const push of [true, false]) for (const standalone of [true, false]) for (const server of [true, false]) {
      const c = { push, standalone, phone, server }
      for (let bits = 1; bits < 16; bits++) {
        const picked = all.filter((_, i) => bits & (1 << i))
        const used = effectiveMethods([...picked], c)
        expect(used.length).toBeGreaterThan(0)
        expect(used.includes('push')).toBe(picked.includes('push') && push && server)
        for (const ch of reminderChannels([...picked], c, false)) if (ch.status !== 'ready') expect(ch.note.length).toBeGreaterThan(10)
      }
      expect(effectiveMethods(['off'], c).filter((m) => m !== 'off')).toEqual([])
    }
  })
  it('iPhone not installed must add to Home Screen first', () => {
    const c = reminderChannels(['push'], { push: true, standalone: false, phone: 'iphone' }, false)[0]
    expect(c.note).toMatch(/Home Screen/)
  })
  it('Other needs a connected app name', () => {
    expect(reminderChannels(['other'], caps, false)[0].status).toBe('needs-setup')
    expect(reminderChannels(['other'], caps, true)[0].status).toBe('ready')
  })
  it('reminder count picks the reminder kinds', () => {
    expect(kindsFor('morning')).toEqual(['morning'])
    expect(kindsFor('workouts')).toEqual(['morning', 'workout', 'checkin', 'event'])
    expect(kindsFor('everything')).toHaveLength(7)
  })
})

describe('name in reminders', () => {
  it('greets by first name', () => {
    expect(greet('Dan')).toBe('Hey Dan')
    expect(greet('  Dan   Cooper ')).toBe('Hey Dan')
    expect(greet('')).toBe('Hey there')
    expect(greet(undefined)).toBe('Hey there')
  })
  it('cleans odd input', () => {
    expect(cleanName('Da<script>n\n')).toBe('Dascriptn')
    expect(cleanName('x'.repeat(50))).toHaveLength(30)
    expect(firstName('Mary Jane')).toBe('Mary')
  })
  it('fills the template on the phone', () => {
    expect(reminderText('morning', 'Dan', { workout: 'Upper workout', kcal: 3070, protein: 122 })).toBe('Hey Dan, today: Upper workout. Aim for 3070 kcal and 122 g protein.')
    expect(reminderText('shake', '')).toBe('Hey there, did you drink your shake yet?')
    expect(reminderText('checkin', 'Dan')).toMatch(/^Hey Dan, .*Sunday check-in/)
  })
  it('templates keep the name placeholder so a server never needs the name', () => {
    for (const t of Object.values(TEMPLATES)) expect(t).toContain('{name}')
    expect(fillTemplate('Hi {name} {unknown}', 'Dan')).toBe('Hi Dan {unknown}')
  })
  it('calendar file for the week is personalised and has alerts', () => {
    const ics = planIcs({ days: [{ date: '2026-12-21', focus: 'Upper', kcal: 3000, protein: 150 }, { date: '2026-12-22', focus: 'Rest', kcal: 3000, protein: 150 }], slots: {}, times: { on: ['workout'] }, count: 'workouts', start: '18:00', meals: 3, name: 'Dan', full: 60 })
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(ics).toContain('Hey Dan')
    expect(ics).toContain('TRIGGER:-PT30M')
  })
})

describe('migrateState', () => {
  it('v1 to v3 keeps answers and converts the old reminder choice', () => {
    const out = migrateState({ done: true, step: 4, profile: { age: 30, remindStyle: 'calendar' } }, 1) as any
    expect(out.profile).toEqual({ age: 30, remindMethods: ['calendar'] })
    expect(out.logs).toEqual([])
    expect(out.weeks).toEqual({})
    expect(out.unitsSet).toBe(true)
    expect(out.step).toBe(4)
  })
  it('unfinished quiz restarts at the first question', () => expect((migrateState({ done: false, step: 7, profile: {} }, 2) as any).step).toBe(0))
  it('current version is untouched', () => expect(migrateState({ a: 1 }, 6)).toEqual({ a: 1 }))
  it('v3 to v4 adds empty workout data and keeps logs', () => {
    const out = migrateState({ done: true, logs: [1], weeks: { a: 1 } }, 3) as any
    expect(out).toMatchObject({ logs: [1], weeks: { a: 1 }, sessions: {}, progress: {}, swaps: {}, moves: {} })
  })
})

import { steps } from '../data/quiz'
import { METHOD_LABEL } from './reminders'
describe('the In app option wording', () => {
  it('is "In app" in the quiz and in Settings', () => {
    const q = steps.find((s) => s.id === 'remindMethods')!
    const labels = 'options' in q ? q.options.map((o) => o.label) : []
    expect(labels).toContain('In app')
    expect(METHOD_LABEL.inapp).toBe('In app')
  })
  it('no longer says "In-app only" or "In app only" anywhere in the options', () => {
    const q = steps.find((s) => s.id === 'remindMethods')!
    const all = ('options' in q ? q.options : []).map((o) => `${o.label} ${o.hint ?? ''}`).join(' ') + Object.values(METHOD_LABEL).join(' ')
    expect(all).not.toMatch(/in[- ]app only/i)
  })
})
