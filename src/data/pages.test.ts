import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Google checks these pages against the app, so they have to say what the code really does.
const about = readFileSync('public/about.html', 'utf8'), privacy = readFileSync('public/privacy.html', 'utf8'), google = readFileSync('src/lib/google.ts', 'utf8')

describe('the pages Google reviews', () => {
  it('the home page links to the privacy policy', () => expect(about).toContain('href="privacy.html"'))
  it('the privacy policy names exactly the permissions the app asks for', () => {
    const asked = [...google.match(/const SCOPES = '([^']+)'/)![1].matchAll(/auth\/([\w.]+)/g)].map((m) => m[1])
    expect([...privacy.matchAll(/<code>(calendar[\w.]+)<\/code>/g)].map((m) => m[1]).sort()).toEqual(asked.sort())
  })
  it('the privacy policy has the Limited Use statement', () => expect(privacy).toMatch(/Google API Services User Data Policy<\/a>, including the Limited Use requirements/))
  it('both work without scripts and load nothing from other sites', () => {
    for (const x of [about, privacy]) { expect(x).not.toMatch(/<script/); expect(x).not.toMatch(/(src|<link[^>]*href)="https?:/) }
  })
})
