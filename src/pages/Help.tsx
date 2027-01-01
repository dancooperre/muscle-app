import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, LinkButton, Screen, SectionTitle, inputCls } from '../components/ui'
import Icon from '../components/Icon'
import { Fold } from '../components/Simple'
import { STEP } from '../lib/simple'
import { FAQ, SUMMARY, searchHelp, type Stop } from '../data/help'
import { isComplete, useStore } from '../store'

/** In the simple layout every group is one line until they open it or search. */
const Group = ({ title, fold, children }: { title: string; fold: boolean; children: ReactNode }) => (fold ? <Fold title={title} keep={`help-${title}`}>{children}</Fold> : <div><SectionTitle>{title}</SectionTitle>{children}</div>)

export default function Help() {
  const nav = useNavigate()
  const { profile, setHelp } = useStore()
  const [q, setQ] = useState('')
  const adult = profile.age === undefined || profile.age >= 18, ready = isComplete(profile)
  const found = searchHelp(q, adult), groups = [...new Set(found.map((t) => t.group))]
  const show = (s: Omit<Stop, 'id'>) => nav(s.path, { state: { show: { id: 'show', ...s } } })
  const asked = FAQ.filter((f) => !q || `${f.q} ${f.a}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Screen title="Help" kicker="More" action={<LinkButton to="/more" size="sm" icon="back">Settings</LinkButton>}>
      <Card tone="hero">
        <h2 className="font-bold">What can this app do for me?</h2>
        <ul className="mt-2 space-y-1.5 text-sm">{SUMMARY.map((s) => <li key={s} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-accent" />{s}</li>)}</ul>
        <Button block className="mt-4" disabled={!ready} onClick={() => setHelp({ asked: 'yes', at: 0 })}>Start the walkthrough again</Button>
        {!ready && <p className="mt-2 text-sm text-muted">It starts after you finish the quiz.</p>}
      </Card>
      <label className="block"><span className="sr-only">Search help</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help" className={inputCls} /></label>
      <p role="status" className="sr-only">{q ? `${found.length + asked.length} answers` : ''}</p>
      {asked.length > 0 && (
        <Group title="Common questions" fold={STEP.tabs && !q.trim()}>
          <Card className="py-2!"><ul className="divide-y divide-line">{asked.map((f) => (
            <li key={f.q}><details className="group"><summary className="flex min-h-12 cursor-pointer items-center gap-2 py-2 font-semibold"><span className="flex-1">{f.q}</span><Icon name="down" size={18} className="shrink-0 text-muted transition group-open:rotate-180" /></summary>
              <p className="pb-2 text-sm text-muted">{f.a}</p>{f.path && ready && <Button size="sm" variant="secondary" className="mb-3" onClick={() => show({ path: f.path!, target: f.target, title: f.q, text: f.a })}>Show me</Button>}</details></li>
          ))}</ul></Card>
        </Group>
      )}
      {groups.map((g) => (
        <Group key={g} title={g} fold={STEP.tabs && !q.trim()}>
          <Card className="py-2!"><ul className="divide-y divide-line">{found.filter((t) => t.group === g).map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{t.title}</p><p className="mt-0.5 text-sm text-muted">{t.text}</p></div>
              {ready && <Button size="sm" variant="secondary" className="shrink-0 px-3!" aria-label={`Show me: ${t.title}`} onClick={() => show(t)}>Show me</Button>}</li>
          ))}</ul></Card>
        </Group>
      ))}
      {!found.length && !asked.length && <Card><p className="text-sm">Nothing found. Try another word, for example "weight" or "calendar".</p></Card>}
    </Screen>
  )
}
