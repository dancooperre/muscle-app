/// <reference types="node" />
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CLIPS, cardioClip, cardioVideo, demoFor, embedUrl, videoFor } from './demos'
import { ABS_MOVES } from './abs'
import { CARDIO_MOVES, findCardio } from './cardio'
import { EXERCISES } from './exercises'
import { RECOVERY_MOVES } from './recovery'
import { COOL_CARDIO, EASY_CARDIO, MOBILITY, STRETCHES } from './warmups'

const dir = 'public/demos', credits = readFileSync('DEMO_CREDITS.md', 'utf8')

describe('exercise demos', () => {
  it('gives every exercise a demo and 2 or 3 short cues', () => {
    for (const e of EXERCISES) {
      expect(e.demo, e.id).toBeDefined()
      expect(e.cues!.length, e.id).toBeGreaterThanOrEqual(2)
      expect(e.cues!.length, e.id).toBeLessThanOrEqual(3)
      for (const c of e.cues!) expect(c.length, `${e.id}: ${c}`).toBeLessThanOrEqual(80)
    }
  })
  it('has only kettlebell and new ab moves without a clip or a video', () => {
    expect(EXERCISES.filter((e) => e.demo!.type === 'search').every((e) => e.equipment === 'kettlebells' || Object.hasOwn(ABS_MOVES, e.id))).toBe(true)
  })
  it('uses real looking video ids, each with its channel', () => {
    const all = [...EXERCISES.map((e) => e.id), ...Object.keys(RECOVERY_MOVES)].flatMap((id) => videoFor(id) ?? [])
    expect(all.length).toBeGreaterThan(95)
    expect(new Set(all.map((v) => v.videoId)).size).toBe(all.length)
    for (const v of all) { expect(v.videoId).toMatch(/^[\w-]{11}$/); expect(v.channel).toBeTruthy(); if (v.endSeconds) expect(v.endSeconds).toBeGreaterThan(v.startSeconds) }
  })
  it('plays only the exercise part when the times are known', () => {
    expect(embedUrl({ videoId: 'abcdefghijk', startSeconds: 12, endSeconds: 27 })).toMatch(/start=12&end=27$/)
    expect(embedUrl({ videoId: 'abcdefghijk', startSeconds: 0 })).toMatch(/start=0$/)
  })
  it('ships every clip as mp4, webm and a still, each under 1 MB, and credits it', () => {
    const files = new Set(Object.values(CLIPS).map((c) => c.file))
    for (const f of files) {
      for (const ext of ['mp4', 'webm', 'webp']) { const p = `${dir}/${f}.${ext}`; expect(existsSync(p), p).toBe(true); expect(statSync(p).size, p).toBeLessThan(1_000_000) }
      expect(credits, f).toContain(`| ${f} |`)
    }
    for (const f of readdirSync(dir)) expect(files.has(f.replace(/\.\w+$/, '')), `${f} is not used`).toBe(true)
  })
  it('shows every animation somewhere: on an exercise or in the cardio list', () => {
    const shown = new Set([...EXERCISES.map((e) => e.id), ...CARDIO_MOVES.map((c) => c.clip), ...Object.keys(RECOVERY_MOVES)])
    expect(Object.keys(CLIPS).filter((id) => !shown.has(id))).toEqual([])
    for (const c of CARDIO_MOVES) expect(demoFor(c.clip).type, c.name).toBe('clip')
    expect(findCardio('running')[0].name).toBe('Running')
    expect(findCardio('bench')).toEqual([])
  })
  it('has an animation and a real video for every stretch, easy move and foam roll', () => {
    for (const id of Object.keys(RECOVERY_MOVES)) { expect(demoFor(id).type, id).toBe('clip'); expect(videoFor(id), id).toBeDefined() }
    for (const m of [...MOBILITY, ...STRETCHES]) { expect(cardioClip(m.name), m.name).toBeDefined(); expect(cardioVideo(m.name), m.name).toBeDefined() }
  })
  it('prefers our clip, and knows the cardio names used in warm-ups', () => {
    expect(demoFor('bench-press').type).toBe('clip')
    expect(cardioClip('Easy bike')?.src).toContain('stationary-cycling')
    expect(cardioClip('March on the spot')).toBeUndefined()
    for (const m of [...EASY_CARDIO, ...COOL_CARDIO]) if (/bike|rowing/i.test(m.name)) expect(cardioClip(m.name), m.name).toBeDefined()
  })
})
