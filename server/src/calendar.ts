import { linkKind } from './calhost'

const MAX = 20_000_000
/**
 * Hands a calendar from Google, Apple or Outlook on to the app, because browsers may not open those links themselves.
 * It goes straight through: the link and the events are never saved or written to a log.
 */
export async function readCalendar(link: unknown, get: typeof fetch): Promise<{ status: number; body?: ReadableStream | null }> {
  let url = typeof link === 'string' ? link : ''
  for (let hop = 0; hop < 4; hop++) {
    if (!linkKind(url)) return { status: 400 }
    let res: Response
    try { res = await get(url, { redirect: 'manual', headers: { Accept: 'text/calendar' }, signal: AbortSignal.timeout(20_000) }) } catch { return { status: 502 } }
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('Location') : null
    if (next) { url = new URL(next, url).href; continue }
    // 404: the person made a new link or stopped sharing it
    if (!res.ok) return { status: [401, 403, 404, 410].includes(res.status) ? 404 : 502 }
    if (!/^text\/calendar\b/i.test(res.headers.get('Content-Type') ?? '')) return { status: 404 }
    if (Number(res.headers.get('Content-Length') ?? 0) > MAX) return { status: 413 }
    return { status: 200, body: res.body }
  }
  return { status: 502 }
}
