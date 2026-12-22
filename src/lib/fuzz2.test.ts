import { describe, expect, it } from 'vitest'
import { finishSession, logSet, rateExercise, sessionProgress, sessionStats, startSession, undoSet } from './session'
import { generateSession, type GenProfile } from './program'
import { nextTarget } from './progress'
import { parseCustomWeight } from './weights'
import { cmToFtIn, fmtAmount, fmtHeight, fmtWeight, ftInToCm } from './units'
import { barbellLoadable, platesPerSide } from './loading'

// small deterministic random numbers so a failure can be repeated
let seed = 12345
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32)
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)]
const ODD = [NaN, Infinity, -Infinity, -1, 0, 0.4, 1, 2.7, 8, 12, 1e9, -0]
const NICE = [0, 0.4, 1, 2.7, 8, 12, 15, 40, 100]

const p: GenProfile = { sex: 'male', weightKg: 80, level: 'beginner', equipment: ['barbell', 'dumbbells', 'machines'], injuries: [], sessionMins: 60 }
const loadout = { units: 'metric' as const, platesKg: [1.25, 2.5, 5, 10, 20], dumbbellsKg: [8, 12, 16], kettlebellsKg: [] }
const finite = (n: unknown) => typeof n === 'number' && Number.isFinite(n)

describe('fuzz: logging sets with odd numbers', () => {
  it('never stores NaN or Infinity, and the session survives a save and reload', () => {
    for (let run = 0; run < 300; run++) {
      let s = startSession('2026-01-05', 'Full body', generateSession(p, { focus: 'Full body', loadout }), false, 1000)
      for (let step = 0; step < 40; step++) {
        const i = Math.floor(rnd() * (s.exercises.length + 2)) - 1
        const act = rnd()
        if (act < 0.6) s = logSet(s, i, { reps: pick(ODD), kg: pick(ODD) }, 1000 + step)
        else if (act < 0.75) s = undoSet(s, i)
        else if (act < 0.95 && s.exercises[i]) s = rateExercise(s, i, pick(['easy', 'ideal', 'hard'] as const), { loadable: [5, 10, 20], level: pick(['new', 'advanced'] as const) }).session
        else s = finishSession(s, 5000)
      }
      const back = JSON.parse(JSON.stringify(s))
      for (const e of back.exercises) for (const x of e.sets) {
        expect(finite(x.reps) && x.reps > 0, `reps ${x.reps}`).toBe(true)
        expect(finite(x.kg) && x.kg >= 0, `kg ${x.kg}`).toBe(true)
      }
      const st = sessionStats(back, 9000)
      expect(finite(st.volumeKg) && finite(st.minutes) && finite(st.sets)).toBe(true)
      expect(finite(sessionProgress(back).sets)).toBe(true)
    }
  })
})

describe('fuzz: progression', () => {
  it('always returns a finite target', () => {
    for (let i = 0; i < 2000; i++) {
      const sets = Array.from({ length: Math.floor(rnd() * 5) }, () => ({ reps: pick(NICE), kg: pick(NICE) }))
      const r = nextTarget({ prev: { kg: pick(NICE), reps: 8 }, sets, rating: pick(['easy', 'ideal', 'hard'] as const), range: [6, 10], region: pick(['upper', 'lower', 'core'] as const), loadable: pick([[], [5], [5, 10, 20], [0]]), everySession: rnd() > 0.5, topSetOnly: rnd() > 0.5 })
      expect(finite(r.target.kg) && finite(r.target.reps), JSON.stringify({ sets })).toBe(true)
      expect(r.why.length).toBeGreaterThan(5)
    }
  })
})

describe('fuzz: typed weights and units', () => {
  it('parseCustomWeight never throws and only returns sane numbers', () => {
    const texts = ['', ' ', 'abc', '-5', '0', '0.0', '1e5', '1,5', '12.5.5', '9'.repeat(400), '.5', '5.', '٣', '１２', '12 kg', '\n7', '00012', '+5', 'Infinity', 'NaN']
    for (const t of texts) for (const units of ['metric', 'imperial'] as const) for (const kind of ['platesKg', 'dumbbellsKg', 'kettlebellsKg'] as const) {
      const r = parseCustomWeight(t, units, kind)
      if ('kg' in r) { expect(finite(r.kg) && r.kg > 0 && r.kg <= 100, `${t}`).toBe(true) }
    }
  })
  it('height and weight formatting never produce NaN', () => {
    for (const cm of [100, 150.5, 175, 229.9, 250]) { expect(fmtHeight(cm, 'imperial')).not.toMatch(/NaN/); const { ft, inches } = cmToFtIn(cm); expect(inches).toBeLessThan(12); expect(Math.abs(ftInToCm(ft, inches) - cm)).toBeLessThan(2.6) }
    for (const kg of [0, 0.5, 20, 400]) for (const u of ['metric', 'imperial'] as const) expect(fmtWeight(kg, u)).not.toMatch(/NaN/)
    for (const unit of ['ml', 'g', 'tbsp', 'tsp', 'scoop', 'piece'] as const) for (const v of [0, 0.5, 1, 250, 1000]) for (const u of ['metric', 'imperial'] as const) expect(fmtAmount(v, unit, u)).not.toMatch(/NaN|undefined/)
  })
  it('plates: loadable weights can always be built from the plates', () => {
    for (const plates of [[], [5], [1.25, 2.5, 5, 10, 20], [0.5, 25], [1.1339, 2.268, 4.536, 11.34, 20.41]]) {
      const loadable = barbellLoadable(plates, 20)
      for (const w of loadable) expect(platesPerSide(w, plates, 20), `${w}`).not.toBeNull()
    }
  })
})
