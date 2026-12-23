import { useEffect, useState } from 'react'
import { Card, LinkButton, Screen, SectionTitle, Why } from '../components/ui'
import { cleanReport, isLate, type Report } from '../lib/checks'
import { AGES, LAWS, REVIEWED, STOPPED } from '../lib/rules'
import { parseYmd, ymd } from '../lib/week'

const day = (d: string) => parseYmd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
const link = 'inline-flex min-h-11 items-center break-words font-semibold text-accent underline'
/** The rules the app follows, and what the monthly check on GitHub found. The person who runs the site reads it here. */
export default function Checks() {
  const [r, setR] = useState<Report | 'none'>()
  useEffect(() => {
    let on = true
    fetch(`${import.meta.env.BASE_URL}checks.json`, { cache: 'no-store' }).then((x) => x.json()).then((x) => { if (on) setR(cleanReport(x) ?? 'none') }).catch(() => { if (on) setR('none') })
    return () => { on = false }
  }, [])
  const report = r === 'none' ? undefined : r
  return (
    <Screen title="Rules and checks" subtitle="The law and health rules this app follows." action={<LinkButton to="/credits" size="sm" icon="back">Credits</LinkButton>}>
      <Card>
        <h2 className="font-bold">Ages</h2>
        <ul className="mt-1 divide-y divide-line text-sm">{[['Creatine', AGES.creatine], ['Protein powder (younger with a parent’s OK, 2 scoops a day at most from 14 to 17)', AGES.proteinPowder], ['Caffeine in shakes', AGES.caffeine], ['Alcohol in the food list', AGES.alcohol]].map(([what, age]) => <li key={what} className="flex justify-between gap-3 py-2"><span>{what}</span><b className="shrink-0">{age} and older</b></li>)}</ul>
        <p className="mt-2 text-sm">{STOPPED.length ? <>Never suggested: <b>{STOPPED.join(', ')}</b>.</> : 'No ingredient is stopped right now.'}</p>
        <p className="mt-2 text-sm text-muted">These rules were last checked on {day(REVIEWED)}.</p>
      </Card>
      <Card>
        <h2 className="font-bold">Laws we know about</h2>
        <ul className="mt-1 divide-y divide-line">{LAWS.map((l) => <li key={l.place} className="py-2"><p className="font-semibold">{l.place}, from {day(l.from)}</p><p className="text-sm">{l.what}</p><a className={link} href={l.url} target="_blank" rel="noreferrer">Read more</a></li>)}</ul>
        <p className="mt-2 text-sm text-muted">This is not legal advice, and other places can have their own rules.</p>
      </Card>
      <div>
        <SectionTitle>Monthly check</SectionTitle>
        <Card>
          <p role="status" className="font-semibold">{!r ? 'Loading...' : !report?.checked ? 'No check has run yet, or you are offline.' : `Last check: ${day(report.checked)}`}</p>
          {report && isLate(report, ymd(new Date())) && <p className="mt-1 text-sm">It is late. Open Actions on GitHub and run "Monthly law and ingredient check".</p>}
          {!!report?.sources.length && <ul className="mt-2 divide-y divide-line text-sm">{report.sources.map((s) => <li key={s.id} className="flex flex-wrap justify-between gap-x-3 py-2"><span>{s.name}</span><b>{s.ok ? 'Checked' : `Not checked${s.note ? `: ${s.note}` : ''}`}</b></li>)}</ul>}
          <Why>A program looks for new state bills, FDA rules and recalls on the first Sunday of every month. It can miss things, and it never changes a rule by itself: a person reads what it found and decides. Bills come from <a className="underline" href="https://legiscan.com" target="_blank" rel="noreferrer">LegiScan</a> (CC BY 4.0), rules from the Federal Register and recalls from openFDA.</Why>
        </Card>
      </div>
      {!!report?.found.length && <div>
        <SectionTitle>What it found</SectionTitle>
        <Card className="py-2!"><ul className="divide-y divide-line">{report.found.map((x) => <li key={x.id} className="py-2"><a className={link} href={x.url} target="_blank" rel="noreferrer">{x.title}</a><p className="break-words text-sm">{x.what}</p><p className="text-xs text-muted">{x.source}, found {day(x.date)}</p></li>)}</ul></Card>
      </div>}
    </Screen>
  )
}
