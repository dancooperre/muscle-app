// The monthly check, as plain functions. Nothing here decides what a law means: it only finds what is new and says where to read it.
import { createHash } from 'node:crypto'

/** Text from other sites, safe to put in a note: one line, no mentions, no markdown or HTML. */
export const clean = (t, n = 200) => String(t ?? '').replace(/<[^>]*>/g, ' ').replace(/[@#`*_[\]()<>|\\~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n)
export const okUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && !/[\s()<>]/.test(u) ? x.href : undefined } catch { return undefined } }
const PASSED = /\b(?:signed|enacted|chaptered|approved by (?:the )?governor|became law|effective|public (?:law|act))\b/i

/** LegiScan search results. A bill is news the first time we see it, and once more when it becomes law. */
export function bills(json, about, not = /^$/) {
  if (json?.status !== 'OK') throw new Error(clean(json?.alert?.message ?? 'no answer'))
  return Object.entries(json.searchresult ?? {}).flatMap(([k, b]) => {
    if (k === 'summary' || !about.test(b.title ?? '') || not.test(b.title ?? '') || !okUrl(b.url)) return []
    const law = PASSED.test(b.last_action ?? '')
    return [{ id: `bill:${b.bill_id}${law ? ':law' : ''}`, title: `${clean(b.state, 4)} ${clean(b.bill_number, 20)}: ${clean(b.title)}`, what: `${law ? 'It may be law now. ' : ''}Last step: ${clean(b.last_action, 120)} (${clean(b.last_action_date, 10)})`, url: okUrl(b.url) }]
  })
}
export const rules = (json, about, not = /^$/) => {
  if (!json || typeof json.count !== 'number') throw new Error('no answer')
  return (json.results ?? []).flatMap((d) => (about.test(`${d.title} ${d.abstract ?? ''}`) && !not.test(d.title ?? '') && okUrl(d.html_url) ? [{ id: `rule:${clean(d.document_number, 30)}`, title: clean(d.title), what: `${clean(d.type, 30)}, ${clean(d.publication_date, 10)}`, url: okUrl(d.html_url) }] : []))
}
/** Only the two most serious classes. Class 3 is for things such as a wrong label color. */
export const recalls = (json, term = '', not = /^$/) => (json?.results ?? []).filter((r) => {
  // the food itself, not something that only has it in the ingredient list
  const what = String(r.product_description ?? '').split(/ingredients?\b/i)[0]
  return /^Class I{1,2}$/.test(r.classification ?? '') && what.toLowerCase().includes(term.toLowerCase()) && !new RegExp(`\\b(?:${not.source})\\b`, 'i').test(what)
}).map((r) => ({
  id: `recall:${clean(r.recall_number, 30)}`, title: `${clean(r.recalling_firm, 80)}: ${clean(r.product_description, 140)}`, what: `${clean(r.classification, 10)} recall. ${clean(r.reason_for_recall)}`,
  url: 'https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts' }))

/** The sentences of a page that matter to us, so a new menu or date on the page is not news. */
export function sentences(html, keep) {
  const text = html.replace(/<(script|style|nav|header|footer)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(?:p|li|h\d|div|td)>/gi, '. ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ')
  return [...new Set(text.split(/(?<=[.!?])\s+/).map((s) => s.replace(/[\s.]+/g, ' ').trim().toLowerCase()).filter((s) => s.length > 20 && keep.test(s)))].sort()
}
export function page(p, html, before) {
  const found = sentences(html, new RegExp(p.keep, 'i'))
  if (!found.length) throw new Error('the page has no text we know')
  const print = createHash('sha256').update(found.join('\n')).digest('hex').slice(0, 16)
  return { print, items: before && before !== print ? [{ id: `page:${p.id}:${print}`, title: `${p.name} changed`, what: 'The words we rely on are different now. Read the page and compare it with our rules.', url: p.url }] : [] }
}

/** Puts this month's results together with what we knew. */
export function merge(old, results, today) {
  const seen = new Set(old.seen ?? []), fresh = []
  for (const r of results) for (const x of r.items ?? []) if (!seen.has(x.id)) { seen.add(x.id); fresh.push({ ...x, date: today, source: r.name }) }
  const sources = results.map((r) => { const was = old.sources?.find((s) => s.id === r.id); return { id: r.id, name: r.name, ok: !r.error, lastOk: r.error ? was?.lastOk ?? null : today, ...(r.error ? { note: clean(r.error, 120) } : {}), ...(r.print ?? was?.print ? { print: r.print ?? was.print } : {}) } })
  return { fresh, state: { checked: today, sources, found: [...fresh, ...(old.found ?? [])].slice(0, 60), seen: [...seen].slice(-3000) } }
}
/** Sources to tell about: they failed now and gave nothing for over 45 days, or never worked. */
export const broken = (state) => state.sources.filter((s) => !s.ok && (!s.lastOk || (Date.parse(state.checked) - Date.parse(s.lastOk)) / 864e5 > 45))

export function note(fresh, bad, repo) {
  const out = []
  if (fresh.length) {
    out.push(`The monthly check found ${fresh.length} new ${fresh.length === 1 ? 'thing' : 'things'}. Nothing in the app has changed.`, '')
    for (const s of [...new Set(fresh.map((x) => x.source))]) out.push(`### ${s}`, ...fresh.filter((x) => x.source === s).slice(0, 40).map((x) => `- [ ] [${x.title}](${x.url})\n  ${x.what}`), '')
    out.push('### What to do', '1. Open each link. Most will not matter to the app: tick them and go on.', `2. Does one change who may have something? Edit [the rules file](https://github.com/${repo}/edit/main/src/data/rules.json): raise an age, or add a name to "stopped". Save, and the site updates itself.`, '3. Not sure? Ask a lawyer or a pharmacist. The app keeps the strict rule until then.', '4. Close this note.')
  }
  if (bad.length) out.push('', '### Sources that do not work', ...bad.map((s) => `- ${s.name}: ${s.note ?? 'no answer'}`))
  return out.join('\n')
}
