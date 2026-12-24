import { describe, expect, it } from 'vitest'
import { FRESH, LINK_MAX, cleanLinks, readDue, readLink, tidyLink, whyNot, type CalLink } from './callinks'
import { busyOf, eventsOn } from './mycal'
import { cleanPlanner } from './planner'

const NOW = new Date(2026, 11, 28, 12), G = 'https://calendar.google.com/calendar/ical/sam%40example.com/private-abc/basic.ics'
const at = (h: number) => new Date(2026, 11, 29, h).getTime(), ev = (t: string, h: number) => ({ t, s: at(h), e: at(h + 1) })
const link = (x: Partial<CalLink> = {}): CalLink => ({ url: G, name: 'Home', at: 0, events: [], ...x })
const ics = (title: string) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Sam\\, home', 'BEGIN:VEVENT', 'UID:a', 'DTSTART:20261229T150000Z', 'DTEND:20261229T160000Z', `SUMMARY:${title}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
const server = (status: number, text = '') => { const sent: string[] = []; return { sent, get: (async (_: string, o: RequestInit) => { sent.push(String(o.body)); return new Response(text, { status }) }) as unknown as typeof fetch } }

describe('a pasted calendar link', () => {
  it('takes the links of Google, Apple and Outlook as people copy them', () => {
    expect(tidyLink('  webcal://p42-caldav.icloud.com/published/2/abc\n')).toBe('https://p42-caldav.icloud.com/published/2/abc')
    for (const u of [G, 'webcal://p42-caldav.icloud.com/published/2/abc', 'https://outlook.live.com/owa/calendar/a/b/cid-c/calendar.ics']) expect(whyNot(u), u).toBeUndefined()
  })
  it('says which link they need when it is another one', () => {
    expect(whyNot('')).toMatch(/Paste/)
    expect(whyNot('https://calendar.google.com/calendar/u/0?cid=abc')).toMatch(/Secret address/)
    expect(whyNot('https://outlook.live.com/owa/calendar/a/b/calendar.html')).toMatch(/ICS/)
    expect(whyNot('https://example.com/a.ics')).toMatch(/import a file/)
    expect(whyNot(G, [link()])).toMatch(/already/)
    expect(whyNot(G, Array.from({ length: LINK_MAX }, (_, i) => link({ url: `x${i}` })))).toMatch(/Take one out/)
  })
  it('sends only the link, and gets the events and the name', async () => {
    const s = server(200, ics('Dentist')), r = await readLink(G, NOW, s.get)
    expect(s.sent).toEqual([JSON.stringify({ url: G })])
    expect(r).toEqual({ ok: true, name: 'Sam, home', events: [{ t: 'Dentist', s: Date.UTC(2026, 11, 29, 15), e: Date.UTC(2026, 11, 29, 16) }] })
  })
})
describe('keeping it up to date', () => {
  it('takes new events over, and leaves a calendar alone that was just read', async () => {
    const old = link({ events: [ev('Old', 9)] }), s = server(200, ics('New'))
    const [l] = (await readDue([old], NOW.getTime(), false, s.get))([old])
    expect([l.events.map((e) => e.t), l.at, l.name]).toEqual([['New'], NOW.getTime(), 'Home'])
    await readDue([{ ...l, at: NOW.getTime() - FRESH + 1000 }], NOW.getTime(), false, s.get)
    expect(s.sent.length).toBe(1)
    await readDue([l], NOW.getTime(), true, s.get)
    expect(s.sent.length).toBe(2)
  })
  it('keeps the events when there is no internet, and says when a link is gone', async () => {
    const old = link({ events: [ev('Old', 9)] })
    expect((await readDue([old], NOW.getTime(), false, server(502).get))([old])).toEqual([old])
    expect((await readDue([old], NOW.getTime(), false, server(404).get))([old])).toEqual([{ ...old, gone: true }])
  })
  it('does not bring back a calendar they took out while it was read', async () => {
    expect((await readDue([link()], NOW.getTime(), false, server(200, ics('New')).get))([])).toEqual([])
  })
  it('counts as busy, shows one event once, and is saved', () => {
    const c = { links: [link({ events: [ev('Work', 9)] })], file: { at: '2026-12-28', events: [ev('Work', 9), ev('Gym', 12)] } }
    expect(eventsOn(c, ['2026-12-29']).map((e) => e.title)).toEqual(['Work', 'Gym'])
    expect(busyOf({ links: c.links }, ['2026-12-29'])).toEqual([{ start: at(9), end: at(10) }])
    expect(cleanPlanner({ links: c.links }).links).toEqual(c.links)
    expect(cleanLinks([{ url: 'https://evil.example/x.ics' }, null, { url: G, events: 'x' }])).toEqual([{ url: G, name: 'Google Calendar', at: 0, events: [] }])
  })
})
