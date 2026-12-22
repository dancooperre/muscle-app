import { describe, expect, it } from 'vitest'
import { makeBackup, parseBackup } from './backup'

const raw = JSON.stringify({ state: { profile: { name: 'Sam', age: 30 }, sessions: { '2026-12-01': { date: '2026-12-01', focus: 'Push', exercises: [], startedAt: 1 } } }, version: 7 })

describe('backup', () => {
  it('round-trips', () => {
    const b = makeBackup(raw, 'dark', new Date('2026-12-22T10:00:00Z'))
    expect(b.app).toBe('muscle-app')
    const r = parseBackup(JSON.stringify(b), 7)
    expect(r.ok).toBe(true)
    if (r.ok) { expect(r.theme).toBe('dark'); expect(r.summary.sessions).toBe(1) }
  })
  it('empty or damaged storage still exports', () => {
    expect(makeBackup(null, null).state).toEqual({})
    expect(makeBackup('{{{', null).state).toEqual({})
  })
  it('rejects junk', () => {
    for (const t of ['', 'nope', '[]', 'null', '{"app":"other"}', '{"app":"muscle-app"}', '{"app":"muscle-app","state":null}'])
      expect(parseBackup(t, 7).ok).toBe(false)
  })
  it('rejects newer backups', () => {
    const b = makeBackup(JSON.stringify({ state: {}, version: 99 }), null)
    expect(parseBackup(JSON.stringify(b), 7).ok).toBe(false)
  })
  it('survives damaged contents', () => {
    const t = JSON.stringify({ app: 'muscle-app', state: { sessions: 5, profile: [], prefs: 'x', timeOverride: { until: 3 } }, storeVersion: 7 })
    expect(() => parseBackup(t, 7)).not.toThrow()
  })
})
