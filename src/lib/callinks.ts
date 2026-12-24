import { linkKind, type LinkKind } from '../../server/src/calhost'
import { cleanFile, readIcs, type FileEvent } from './mycal'
import { pushServer } from './pushsync'

export { linkKind }
/**
 * Live calendar links (Dan, December 24, 2026). People paste the private link of their Google, Apple or Outlook calendar once,
 * and new events come over by themselves while the app is open. Browsers may not open those links, so our server hands them on.
 */
export interface CalLink { url: string; name: string; /** when it was last read, in ms */ at: number; events: FileEvent[]; /** the link stopped working */ gone?: true }
export const NAMES: Record<LinkKind, string> = { google: 'Google Calendar', apple: 'Apple Calendar', outlook: 'Outlook' }
export const LINK_MAX = 6
/** how old a calendar may get while the app is open */
export const FRESH = 5 * 60_000

/** What they pasted, made ready: Apple gives webcal links, and a copied link often has spaces around it. */
export const tidyLink = (raw: string): string => raw.trim().replace(/^<|>$/g, '').replace(/^webcals?:\/\//i, 'https://')
/** Undefined when the link is fine, or what is wrong with it in plain words. */
export function whyNot(raw: string, have: CalLink[] = []): string | undefined {
  const url = tidyLink(raw)
  if (!url) return 'Paste your calendar link first.'
  if (have.some((l) => l.url === url)) return 'That calendar is already connected.'
  if (linkKind(url)) return have.length >= LINK_MAX ? `You can connect ${LINK_MAX} calendars. Take one out first.` : undefined
  if (/calendar\.google\.com|calendar\.app\.google/i.test(url)) return 'That is a different Google link. You need the one called "Secret address in iCal format". It ends in .ics.'
  if (/outlook\.|office/i.test(url)) return 'That is a different Outlook link. You need the ICS link. It ends in .ics.'
  if (/icloud\.com/i.test(url)) return 'That is a different Apple link. Turn on Public Calendar, then copy the link from there.'
  return 'That is not a Google, Apple or Outlook calendar link. For other calendars, import a file.'
}

export type Read = { ok: true; events: FileEvent[]; name?: string } | { ok: false; gone: boolean }
export async function readLink(url: string, now = new Date(), get: typeof fetch = fetch): Promise<Read> {
  try {
    const res = await get(`${pushServer()}/calendar`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ url }) })
    if (!res.ok) return { ok: false, gone: res.status === 404 || res.status === 400 }
    const text = await res.text(), events = await readIcs([text], now)
    return { ok: true, events, name: /^X-WR-CALNAME:(.+)$/m.exec(text)?.[1].replace(/\\(.)/g, '$1').trim().slice(0, 60) || undefined }
  } catch { return { ok: false, gone: false } }
}
/** Reads every link that is due and says how to change the saved list. Without internet nothing changes. */
export async function readDue(links: CalLink[], now: number, all = false, get?: typeof fetch): Promise<(list: CalLink[]) => CalLink[]> {
  const got = new Map(await Promise.all(links.filter((l) => all || now - l.at >= FRESH || l.at > now).map(async (l) => [l.url, await readLink(l.url, new Date(now), get)] as const)))
  return (list) => list.map((l) => {
    const r = got.get(l.url)
    if (!r) return l
    if (!r.ok) return r.gone ? { ...l, gone: true as const } : l
    return { url: l.url, name: l.name, at: now, events: r.events }
  })
}
export function cleanLinks(raw: unknown): CalLink[] {
  return (Array.isArray(raw) ? raw : []).flatMap((v): CalLink[] => {
    if (typeof v?.url !== 'string' || !linkKind(v.url)) return []
    const f = cleanFile({ at: '2000-01-01', events: v.events })
    return [{ url: v.url, name: typeof v.name === 'string' && v.name ? v.name.slice(0, 60) : NAMES[linkKind(v.url)!], at: f && Number.isFinite(v.at) ? v.at : 0, events: f?.events ?? [], ...(v.gone === true ? { gone: true as const } : {}) }]
  }).slice(0, LINK_MAX)
}
