/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { cleanHelp, FAQ, searchHelp, SUMMARY, TIPS, TOPICS, TOUR, WELCOME } from './help'
import { SETTINGS, TABS } from './tabs'
import { parseBackup, makeBackup } from '../lib/backup'

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : /\.tsx$/.test(f.name) ? [`${dir}/${f.name}`] : []))
const code = files('src').map((f) => readFileSync(f, 'utf8')).join('\n'), app = readFileSync('src/App.tsx', 'utf8'), more = readFileSync('src/pages/More.tsx', 'utf8')

describe('help covers the whole app', () => {
  it('explains every tab, in Help and in the walkthrough', () => {
    for (const t of TABS) { expect(TOPICS.some((x) => x.path === t.to), t.label).toBe(true); expect(TOUR.some((x) => x.path === t.to), t.label).toBe(true) }
  })
  it('explains every Settings section, in Help and in the walkthrough', () => {
    for (const id of Object.keys(SETTINGS)) {
      expect(more, id).toContain(`<Section id="${id}">`)
      expect(TOPICS.some((x) => x.target === `set-${id}`), id).toBe(true)
      expect(TOUR.filter((x) => x.target === `set-${id}`), id).toHaveLength(1)
    }
    // a new section has to use <Section>, so it can not be forgotten here
    expect(more.match(/<SectionTitle>/g)).toHaveLength(1)
  })
  it('points at pages and things that are really there', () => {
    for (const x of [...TOUR, ...TOPICS, ...FAQ]) {
      if (x.path) expect(app, x.path).toContain(`path="${x.path.split('?')[0]}"`)
      if (x.target && !x.target.startsWith('set-')) expect(code, x.target).toMatch(new RegExp(`(help|data-help)="${x.target}"`))
    }
  })
  it('uses labels that are on the screen', () => {
    for (const w of ["I'm spent today", 'How are you today?', 'Log a workout or sport', 'Update my plan', 'Start gym mode', 'Start in list view', 'Looks good, start', 'Move to another day', 'Plate calculator', 'Change what I did', 'Add one food or a drink', 'Scan a food', 'Shake builder', 'Fill my gap', 'Plan ahead', 'My recipes', 'Shopping list', 'Eating settings', 'Test reminder', 'Edit all my answers', 'Erase all my data', 'Update app', 'Daily Fuel', 'Export', 'Do later'])
      expect(code, w).toContain(w)
  })
  it('keeps every card to 2 short sentences', () => {
    for (const x of [...TOUR, ...WELCOME, ...Object.values(TIPS).map((text) => ({ text }))]) { expect(x.text.split(/[.?!](?:\s|$)/).filter(Boolean).length, x.text).toBeLessThanOrEqual(2); expect(x.text.length, x.text).toBeLessThanOrEqual(150) }
    for (const x of TOPICS) expect(x.text.length, x.title).toBeLessThanOrEqual(190)
    expect(SUMMARY.length).toBeLessThanOrEqual(5)
  })
  it('has different ids', () => { for (const l of [TOPICS, TOUR]) expect(new Set(l.map((x) => x.id)).size).toBe(l.length) })
})

describe('searching', () => {
  it('finds things by other words too', () => {
    expect(searchHelp('superset', true).map((t) => t.id)).toContain('table')
    expect(searchHelp('  KG ', true).some((t) => t.target === 'set-units')).toBe(true)
    expect(searchHelp('zzz', true)).toEqual([])
  })
  it('hides food scores and logging under 18', () => {
    const t = searchHelp('', false).map((x) => x.id)
    expect(t).toContain('scan') // scanning is for everyone
    for (const id of ['fuel', 'addfood', 'score']) expect(t).not.toContain(id)
  })
})

describe('what was seen is saved', () => {
  it('goes along in the backup, and odd data is dropped', () => {
    const help = { asked: 'yes', at: 3, tips: ['gym'] }
    const r = parseBackup(JSON.stringify(makeBackup(JSON.stringify({ state: { help }, version: 7 }), null)), 7)
    expect(r.ok && JSON.parse(r.storeJson).state.help).toEqual(help)
    expect(cleanHelp({ asked: 'maybe', at: 999, tips: ['x', 'shake'] })).toEqual({ tips: ['shake'] })
    expect(cleanHelp(null)).toEqual({ tips: [] })
  })
})
