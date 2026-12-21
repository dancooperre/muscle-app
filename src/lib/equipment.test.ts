import { describe, expect, it } from 'vitest'
import { isBodyweightOnly, normalizeGear, ownedGear, toggleGear } from './equipment'
import { migrateState } from './migrate'
import { steps } from '../data/quiz'
import { describe as describeAnswer } from './answers'

describe('equipment choice', () => {
  it('bodyweight only is exclusive: it clears the rest', () => {
    expect(toggleGear(['barbell', 'dumbbells'], 'bodyweight')).toEqual(['bodyweight'])
  })
  it('picking any equipment unchecks bodyweight only', () => {
    expect(toggleGear(['bodyweight'], 'bands')).toEqual(['bands'])
    expect(toggleGear(['bands'], 'pullup')).toEqual(['bands', 'pullup'])
  })
  it('unticking the last item leaves nothing, which still means bodyweight only', () => {
    const none = toggleGear(['bands'], 'bands')
    expect(none).toEqual([])
    expect(isBodyweightOnly(none)).toBe(true)
  })
  it('knows who owns gear', () => {
    expect(ownedGear(['bodyweight'])).toEqual([])
    expect(isBodyweightOnly(['bodyweight'])).toBe(true)
    expect(isBodyweightOnly(['kettlebells'])).toBe(false)
    expect(normalizeGear(['barbell', 'bodyweight'])).toEqual(['barbell'])
    expect(normalizeGear([])).toEqual(['bodyweight'])
  })
  it('the quiz question has the new title, all gear and the exclusive option', () => {
    const s = steps.find((x) => x.id === 'equipment')!
    expect(s.title).toBe('What equipment do you have access to?')
    expect(s.kind === 'multi' && s.exclusive).toBe('bodyweight')
    const values = s.kind === 'multi' ? s.options.map((o) => o.value) : []
    expect(values).toEqual(['barbell', 'dumbbells', 'machines', 'cables', 'bands', 'kettlebells', 'pullup', 'bodyweight'])
    expect(s.kind === 'multi' && s.options.find((o) => o.value === 'bodyweight')?.label).toBe('None of these, bodyweight only')
  })
  it('asks for kettlebell sizes only when kettlebells are ticked', () => {
    const k = steps.find((x) => x.id === 'kettlebells')!
    expect(k.when?.({ equipment: ['kettlebells'] })).toBe(true)
    expect(k.when?.({ equipment: ['barbell'] })).toBe(false)
  })
  it('shows the choice in your answers', () => {
    const s = steps.find((x) => x.id === 'equipment')!
    expect(describeAnswer(s, { equipment: ['bodyweight'] }, 'metric')).toBe('None of these, bodyweight only')
    expect(describeAnswer(s, { equipment: ['bands', 'pullup'] }, 'metric')).toBe('Resistance bands, Pull-up bar')
  })
})

describe('saved equipment from an older version', () => {
  const run = (equipment: string[]) => (migrateState({ profile: { equipment }, done: true }, 4).profile as { equipment: string[] }).equipment
  it('drops the old Bodyweight tick when there is other gear', () => expect(run(['barbell', 'bodyweight'])).toEqual(['barbell']))
  it('keeps "just my body" as bodyweight only', () => expect(run(['bodyweight'])).toEqual(['bodyweight']))
  it('gym machine users also keep their cable exercises', () => expect(run(['machines'])).toEqual(['machines', 'cables']))
})
