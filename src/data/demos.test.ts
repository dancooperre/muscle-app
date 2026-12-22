/// <reference types="node" />
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CLIPS, cardioClip, demoFor, embedUrl, videoFor } from './demos'
import { EXERCISES } from './exercises'
import { COOL_CARDIO, EASY_CARDIO } from './warmups'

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
  it('has at most the two kettlebell moves without a clip or a video', () => {
    expect(EXERCISES.filter((e) => e.demo!.type === 'search').map((e) => e.id).sort()).toEqual(['kb-seated-pass', 'kb-toss'])
  })
  it('uses real looking video ids, each with its channel', () => {
    const all = EXERCISES.flatMap((e) => videoFor(e.id) ?? [])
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
  it('prefers our clip, and knows the cardio names used in warm-ups', () => {
    expect(demoFor('bench-press').type).toBe('clip')
    expect(cardioClip('Easy bike')?.src).toContain('stationary-cycling')
    expect(cardioClip('March on the spot')).toBeUndefined()
    for (const m of [...EASY_CARDIO, ...COOL_CARDIO]) if (/bike|rowing/i.test(m.name)) expect(cardioClip(m.name), m.name).toBeDefined()
  })
})
