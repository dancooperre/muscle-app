import { parseYmd } from './week'

/** What the monthly check on GitHub writes to public/checks.json (tools/watch). */
export interface Found { id: string; date: string; source: string; title: string; what: string; url: string }
export interface Report { checked?: string; sources: { id: string; name: string; ok: boolean; note?: string }[]; found: Found[] }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, n = 300): string => (typeof v === 'string' ? v.slice(0, n) : '')
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
export function cleanReport(v: unknown): Report | undefined {
  if (!isObj(v)) return undefined
  return {
    ...(isDay(v.checked) ? { checked: v.checked } : {}),
    sources: (Array.isArray(v.sources) ? v.sources : []).filter(isObj).filter((s) => str(s.id) && str(s.name)).map((s) => ({ id: str(s.id), name: str(s.name), ok: s.ok === true, ...(str(s.note) ? { note: str(s.note) } : {}) })),
    // these words come from other sites, so only plain text and safe links go on the page
    found: (Array.isArray(v.found) ? v.found : []).filter(isObj).filter((x) => str(x.id) && str(x.title) && isDay(x.date) && /^https:\/\//.test(str(x.url, 2000))).map((x) => ({ id: str(x.id), date: x.date as string, source: str(x.source), title: str(x.title), what: str(x.what), url: str(x.url, 2000) })),
  }
}
/** It runs once a month, so more than 40 days without one means something stopped. */
export const isLate = (r: Report, today: string): boolean => !!r.checked && (parseYmd(today).getTime() - parseYmd(r.checked).getTime()) / 864e5 > 40
