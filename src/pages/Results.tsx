import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import LeadCard from '../components/LeadCard'
import ResultSheet from '../components/ResultSheet'
import { Button, Card, IconButton, LinkButton, Screen, Why } from '../components/ui'
import { TESTS, testOf, type TestId } from '../data/tests'
import { aimFor, compared, dropResult, retestDue, showResult, standing, testsFor, timedBy } from '../lib/results'
import { positionOf, sportText } from '../lib/sportplan'
import { shortDate } from '../lib/timeset'
import { toast } from '../lib/toast'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

/** Sport tests: where they are, how it changed and what to aim for. */
export default function Results() {
  const { profile: p, results, setResults, units } = useStore(), today = ymd(new Date())
  const [open, setOpen] = useState<TestId | 'any'>(), [all, setAll] = useState(false)
  if (!isComplete(p)) return <Navigate to="/quiz" replace />
  const ids = all ? TESTS.map((t) => t.id) : testsFor(p.sport, results)
  return (
    <Screen kicker={sportText(p.sport) ?? 'Your sport'} title="Test results" subtitle="How fast, how high, how long. Test again every 6 weeks or so." action={<LinkButton to="/full-plan" size="sm">Full plan</LinkButton>}>
      <Card help="results" tone="hero">
        <h2 className="font-bold">What are your best times?</h2>
        <p className="mt-1 text-sm">{sportText(p.sport) ? 'These are the tests people do in your sport. ' : ''}Type in what your coach wrote down, or test yourself when you are rested. It stays on your phone.</p>
        <Button className="mt-3" icon="plus" onClick={() => setOpen('any')}>Add a result</Button>
      </Card>
      {positionOf(p.sport) ? <LeadCard p={p} /> : <Card><h2 className="font-bold">Which sport do you do?</h2><p className="mt-1 text-sm text-muted">Every sport runs different distances. Pick yours, and you see its tests and what your times mean for your plan.</p><LinkButton to="/sport" size="sm" variant="primary" className="mt-3">Pick my sport</LinkButton></Card>}
      {ids.map((id) => {
        const t = testOf(id), list = results[id], s = standing(id, list), c = compared(p, id, s?.last), aim = aimFor(id, s?.best), show = (v: number) => showResult(t, v, units)
        return (
          <Card key={id}>
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{t.label}</h2><Button size="sm" variant="secondary" aria-label={`Add a result for ${t.label}`} onClick={() => setOpen(id)}>Add</Button></div>
            {!s ? <p className="mt-1 text-sm text-muted">{t.how}</p> : <>
              <p className="mt-1 text-3xl font-extrabold tabular-nums">{show(s.last.v)}</p>
              <p className="text-sm text-muted">{shortDate(s.last.d)}{timedBy(t, s.last) ? `, ${timedBy(t, s.last)}` : ''}{s.best !== s.last ? `. Your best is ${show(s.best.v)}` : ''}.</p>
              {s.first && <p className="mt-2 text-sm font-semibold">{s.change === 'same' ? `About the same as on ${shortDate(s.first.d)}. ${id === 'dash40' ? 'A difference this small is only the timing.' : ''}` : s.change === 'better' ? `Better than ${show(s.first.v)} on ${shortDate(s.first.d)}.` : `It was ${show(s.first.v)} on ${shortDate(s.first.d)}. Tired legs, wind and shoes all change a test, so look at more than one.`}</p>}
              {aim && <p className="mt-2 text-sm">A good aim for the next 8 to 12 weeks: <b>{show(aim[0])} to {show(aim[1])}</b>.</p>}
              {c && <p className="mt-2 text-sm text-muted">{c.usual.who} {c.usual.kind === 'avg' ? 'averaged' : c.usual.kind === 'zone' ? 'starts at' : 'is'} {show(c.usual.v)}{c.v !== s.last.v ? `. With lasers yours would be about ${show(c.v)}` : ''}. {c.level === 'there' ? 'You are there.' : c.level === 'older' ? 'They are older than you, so it is only something to look ahead to.' : 'There is room to grow here.'}</p>}
              {retestDue(s.last, today) && <p className="mt-2 text-sm">Time to test again, on a day you feel fresh.</p>}
              {list!.length > 1 && <ul aria-label={`Results for ${t.label}`} className="mt-3 divide-y divide-line text-sm">{[...list!].reverse().slice(0, 6).map((r) => <li key={`${r.d}${r.hand}`} className="flex min-h-11 items-center justify-between gap-2"><span>{shortDate(r.d)}{timedBy(t, r) ? `, ${timedBy(t, r)}` : ''}</span><span className="flex items-center gap-2 font-semibold tabular-nums">{show(r.v)}<IconButton icon="x" label={`Remove ${show(r.v)} of ${shortDate(r.d)}`} onClick={() => { setResults((x) => dropResult(x, id, r)); toast('Removed') }} /></span></li>)}</ul>}
              {list!.length === 1 && <Button size="sm" variant="ghost" onClick={() => { setResults((x) => dropResult(x, id, list![0])); toast('Removed') }}>Remove</Button>}
            </>}
          </Card>
        )
      })}
      {!all && <Button block variant="ghost" onClick={() => setAll(true)}>Show all tests</Button>}
      <Why>A person with a stopwatch starts late, so a sprint reads about 0.25 seconds too fast. We only compare a stopwatch time with lasers when we know the difference for that test. We compare you only with people of your sex, about your age or named as older, and only when we could read real numbers. For many sports there are none yet. In studies, athletes who got stronger legs ran about 3% faster on average, and that is where the aim comes from. Those groups are small, and everyone grows at their own speed, so the best number to beat is your own.</Why>
      {open && <ResultSheet sport={p.sport} start={open === 'any' ? undefined : open} onClose={() => setOpen(undefined)} />}
    </Screen>
  )
}
