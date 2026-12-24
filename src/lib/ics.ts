export interface CalEvent {
  uid: string
  title: string
  description?: string
  start: Date
  end: Date
  /** a whole day, `end` is not used */
  allDay?: true
  /** minutes before start; each becomes a VALARM */
  alarmMinutes?: number[]
}

const pad = (n: number) => String(n).padStart(2, '0')
export const icsDate = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`

const localDay = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`

export const escapeText = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Fold to at most 75 octets per line, as RFC 5545 requires. */
export function foldLine(line: string): string {
  const enc = new TextEncoder()
  const out: string[] = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const b = enc.encode(ch).length
    const limit = out.length === 0 ? 75 : 74 // continuation lines start with a space
    if (bytes + b > limit) { out.push(cur); cur = ''; bytes = 0 }
    cur += ch
    bytes += b
  }
  out.push(cur)
  return out.join('\r\n ')
}

export function buildIcs(events: CalEvent[], now: Date = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Muscle App//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${icsDate(now)}`, ...(e.allDay ? [`DTSTART;VALUE=DATE:${localDay(e.start)}`] : [`DTSTART:${icsDate(e.start)}`, `DTEND:${icsDate(e.end)}`]), `SUMMARY:${escapeText(e.title)}`)
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`)
    for (const m of e.alarmMinutes ?? []) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title)}`, `TRIGGER:${m === 0 ? 'PT0S' : `-PT${m}M`}`, 'END:VALARM')
    }
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

const q = (o: Record<string, string>) => new URLSearchParams(o).toString()

export const googleLink = (e: CalEvent) =>
  `https://calendar.google.com/calendar/render?${q({ action: 'TEMPLATE', text: e.title, dates: `${icsDate(e.start)}/${icsDate(e.end)}`, details: e.description ?? '' })}`
export const outlookLink = (e: CalEvent) =>
  `https://outlook.live.com/calendar/0/deeplink/compose?${q({ path: '/calendar/action/compose', rru: 'addevent', subject: e.title, startdt: e.start.toISOString(), enddt: e.end.toISOString(), body: e.description ?? '' })}`
export const yahooLink = (e: CalEvent) =>
  `https://calendar.yahoo.com/?${q({ v: '60', title: e.title, st: icsDate(e.start), et: icsDate(e.end), desc: e.description ?? '' })}`

/** An "Add to calendar" web link for calendars that have one. */
export function calendarLinkFor(provider: string, e: CalEvent): string | undefined {
  if (provider === 'google') return googleLink(e)
  if (provider === 'outlook') return outlookLink(e)
  if (provider === 'yahoo') return yahooLink(e)
  return undefined
}

/** Tomorrow 18:00 local, 45 min, alerts 15 minutes before and at start. */
export function testEvent(now: Date = new Date()): CalEvent {
  const start = new Date(now)
  start.setDate(start.getDate() + 1)
  start.setHours(18, 0, 0, 0)
  return {
    uid: `test-${start.getTime()}@muscle-app`,
    title: 'Workout (test event)',
    description: 'Test event from Muscle App. You can delete it.',
    start,
    end: new Date(start.getTime() + 45 * 60000),
    alarmMinutes: [15, 0],
  }
}

export function downloadIcs(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
