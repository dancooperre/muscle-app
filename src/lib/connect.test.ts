import { describe, expect, it, vi } from 'vitest'
import { classifyCalendar, classifyPhone, connect, connectCalendar, connectPhone, connectReminderApp, skipResult, type Deps, type Env } from './connect'
import { buildIcs, calendarLinkFor, escapeText, foldLine, testEvent } from './ics'

const env: Env = { hasBlob: true, hasNotification: true, hasPush: true, hasServiceWorker: true, standalone: true, online: true }
const deps = (over: Partial<Deps> = {}, e: Partial<Env> = {}): Deps => ({
  env: { ...env, ...e }, googleClientId: 'client-id', googleConnect: vi.fn().mockResolvedValue(undefined), now: () => 123, ...over,
})

describe('classify', () => {
  it.each([['Google Calendar', 'google'], ['my gmail', 'google'], ['iCloud', 'apple'], ['Outlook', 'outlook'], ['Hotmail', 'outlook'], ['Yahoo cal', 'yahoo'], ['Fantastical', 'other']])(
    'calendar %s -> %s', (n, p) => expect(classifyCalendar(n)).toBe(p))
  it.each([['iPhone 15', 'iphone'], ['Samsung S24', 'android'], ['Pixel 8', 'android'], ['Nokia 3310', 'android'], ['Fairphone', 'other']])(
    'phone %s -> %s', (n, p) => expect(classifyPhone(n)).toBe(p))
})

describe('connectCalendar', () => {
  it('fails on an empty name', async () => expect((await connectCalendar('  ', deps())).status).toBe('failed'))
  it('Google: real connect succeeds', async () => {
    const d = deps()
    const r = await connectCalendar('Google', d)
    expect(d.googleConnect).toHaveBeenCalledWith('client-id')
    expect(r).toMatchObject({ status: 'connected', method: 'google', provider: 'google' })
  })
  it('Google: fails clearly when no client ID is configured', async () => {
    const d = deps({ googleClientId: undefined })
    const r = await connectCalendar('Google', d)
    expect(r.status).toBe('failed')
    expect(r.message).toMatch(/client ID/)
    expect(d.googleConnect).not.toHaveBeenCalled()
  })
  it('Google: fails when offline', async () => expect((await connectCalendar('Google', deps({}, { online: false }))).message).toMatch(/offline/))
  it('Google: maps a denied sign-in to a clear message', async () => {
    const r = await connectCalendar('Google', deps({ googleConnect: vi.fn().mockRejectedValue(new Error('access_denied')) }))
    expect(r.status).toBe('failed')
    expect(r.message).toMatch(/not allowed/)
  })
  it('Google: popup closed', async () => {
    const r = await connectCalendar('Google', deps({ googleConnect: vi.fn().mockRejectedValue(new Error('popup_closed')) }))
    expect(r.message).toMatch(/closed or blocked/)
  })
  it.each(['Apple', 'Outlook', 'Fantastical'])('%s gets a calendar file', async (n) => {
    const r = await connectCalendar(n, deps())
    expect(r).toMatchObject({ status: 'file', method: 'ics-file' })
    expect(r.message).toMatch(/\.ics/)
  })
  it('file calendars fail when the browser cannot make files', async () =>
    expect((await connectCalendar('Apple', deps({}, { hasBlob: false }))).status).toBe('failed'))
})

describe('connectPhone', () => {
  it('connects when push is supported', async () => expect(await connectPhone('Pixel 8', deps())).toMatchObject({ status: 'connected', provider: 'android', method: 'push' }))
  it('iPhone not installed is told to add to Home Screen', async () => {
    const r = await connectPhone('iPhone', deps({}, { standalone: false }))
    expect(r.status).toBe('connected')
    expect(r.message).toMatch(/Home Screen/)
  })
  it('fails without push support', async () => {
    const r = await connectPhone('Old phone', deps({}, { hasPush: false }))
    expect(r.status).toBe('failed')
    expect(r.message).toMatch(/Calendar alerts/)
  })
  it('fails on an empty name', async () => expect((await connectPhone('', deps())).status).toBe('failed'))
})

describe('connectReminderApp and skip', () => {
  it('offers a calendar file', async () => expect(await connectReminderApp('Todoist', deps())).toMatchObject({ status: 'file', method: 'ics-file' }))
  it('fails with no file support', async () => expect((await connectReminderApp('Todoist', deps({}, { hasBlob: false }))).status).toBe('failed'))
  it('connect() dispatches by target', async () => expect((await connect('phone', 'Pixel', deps())).target).toBe('phone'))
  it('skip saves a calendar file choice', () => expect(skipResult('calendar', ' Foo ', { now: () => 5 })).toMatchObject({ status: 'skipped', method: 'ics-file', name: 'Foo', at: 5 }))
})

describe('calendar files', () => {
  const ev = testEvent(new Date('2026-12-21T10:00:00Z'))
  const ics = buildIcs([ev], new Date('2026-12-21T10:00:00Z'))
  it('is a valid-looking calendar with alerts', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true)
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics).toContain('TRIGGER:-PT15M')
    expect(ics).toContain('TRIGGER:PT0S')
    expect(ics.match(/\r\n/g)!.length).toBe(ics.split('\n').length - 1)
  })
  it('escapes special characters', () => expect(escapeText('a,b;c\nd\\')).toBe('a\\,b\\;c\\nd\\\\'))
  it('folds long lines to 75 octets', () => {
    const out = foldLine('X:' + 'é'.repeat(100))
    for (const l of out.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    expect(out.replace(/\r\n /g, '')).toBe('X:' + 'é'.repeat(100))
  })
  it('has web links for calendars that support them', () => {
    expect(calendarLinkFor('google', ev)).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/)
    expect(calendarLinkFor('outlook', ev)).toMatch(/outlook\.live\.com/)
    expect(calendarLinkFor('yahoo', ev)).toMatch(/calendar\.yahoo\.com/)
    expect(calendarLinkFor('apple', ev)).toBeUndefined()
  })
})
