// Runs once a month on GitHub (.github/workflows/rule-watch.yml). Usage: node tools/watch/run.mjs [state file] [note file]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { bills, broken, merge, note, page, recalls, rules } from './lib.mjs'

const stateFile = process.argv[2] ?? 'public/checks.json', noteFile = process.argv[3] ?? 'note.md'
const S = JSON.parse(readFileSync(new URL('./sources.json', import.meta.url), 'utf8')), old = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {}
const today = new Date().toISOString().slice(0, 10), key = process.env.LEGISCAN_KEY
/** From a week before the last time a source worked, so nothing falls between two checks. The first time: 90 days. */
const since = (id) => { const last = old.sources?.find((s) => s.id === id)?.lastOk; return new Date(last ? Date.parse(last) - 7 * 864e5 : Date.now() - 90 * 864e5).toISOString().slice(0, 10) }

async function get(url, { none = false } = {}) {
  let last
  for (let k = 0; k < 3; k++) {
    if (k) await new Promise((r) => setTimeout(r, 3000 * k))
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; monthly-rule-check)' }, signal: AbortSignal.timeout(20000) })
      if (none && r.status === 404) return null // openFDA says 404 when nothing matches
      if (r.ok) return r
      last = new Error(`answer ${r.status}`)
    } catch (e) { last = new Error(e.name === 'TimeoutError' ? 'no answer in time' : 'could not connect') }
  }
  throw last
}
const json = async (url, o) => (await get(url, o))?.json()
/** Every search has to work, or the source counts as failed and is tried again from the same day next time. */
const all = async (id, name, searches, one) => { try { const items = []; for (const q of searches) items.push(...await one(q)); return { id, name, items: [...new Map(items.map((x) => [x.id, x])).values()] } } catch (e) { return { id, name, error: e.message } } }

const results = await Promise.all([
  key ? all('bills', S.bills.name, S.bills.searches, async (q) => bills(await json(`https://api.legiscan.com/?${new URLSearchParams({ key, op: 'getSearch', state: 'ALL', query: q })}`), new RegExp(S.bills.about, 'i'), new RegExp(S.bills.not, 'i')))
    : { id: 'bills', name: S.bills.name, error: 'needs the free LegiScan key' },
  all('rules', S.rules.name, S.rules.searches, async (q) => {
    const u = new URLSearchParams({ per_page: '100', 'conditions[term]': q, 'conditions[agencies][]': 'food-and-drug-administration', 'conditions[publication_date][gte]': since('rules') })
    for (const t of ['RULE', 'PRORULE']) u.append('conditions[type][]', t)
    return rules(await json(`https://www.federalregister.gov/api/v1/documents.json?${u}`), new RegExp(S.rules.about, 'i'), new RegExp(S.rules.not, 'i'))
  }),
  all('recalls', S.recalls.name, S.recalls.searches, async (q) => recalls(await json(`https://api.fda.gov/food/enforcement.json?limit=100&search=${encodeURIComponent(`report_date:[${since('recalls').replaceAll('-', '')} TO ${today.replaceAll('-', '')}] AND product_description:"${q}"`)}`, { none: true }), q, new RegExp(S.recalls.not, 'i'))),
  ...S.pages.map(async (p) => { try { return { id: p.id, name: p.name, ...page(p, await (await get(p.url)).text(), old.sources?.find((s) => s.id === p.id)?.print) } } catch (e) { return { id: p.id, name: p.name, error: e.message } } }),
])
const { fresh, state } = merge(old, results, today), bad = broken(state)
writeFileSync(stateFile, JSON.stringify(state, null, 1) + '\n')
const text = note(fresh, bad, process.env.GITHUB_REPOSITORY ?? 'owner/repo')
if (text) writeFileSync(noteFile, text)
for (const s of state.sources) console.log(s.ok ? 'ok    ' : 'FAILED', s.name, s.note ?? '')
console.log(`${fresh.length} new`)
// nothing at all worked: fail, so GitHub sends an email about it
if (state.sources.every((s) => !s.ok)) process.exitCode = 1
