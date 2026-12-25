import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import BuyInfo from '../components/BuyInfo'
import { VestThisWeek } from '../components/VestCard'
import { Button, Card, LinkButton, Screen, Why } from '../components/ui'
import { gearOf } from '../lib/equipment'
import { toast } from '../lib/toast'
import { fmtWeight } from '../lib/units'
import { ownsVest, roundVest, vestClosed, vestMax, vestShown } from '../lib/vest'
import { ymd } from '../lib/week'
import { isComplete, useStore } from '../store'

const ASK = ['Pain now, an injury this year, or a stress fracture ever', 'Back, neck, joint or balance problems', 'Weak bones, or you fall easily', 'A heart or lung condition, or high blood pressure that is not under control', 'You are pregnant', 'You eat very little, or your period stopped', 'You have run regularly for less than 8 weeks']
const STOP = 'Take it off and stop for chest pain, dizziness, numbness, limping, or sharp pain in one spot. Call emergency services for chest pain or fainting. Shin, foot or hip pain that comes back needs a doctor.'

/** Running with a weighted vest: adults only, off until they turn it on. */
export default function Vest() {
  const { profile, units, health, vest, setVest, setGear } = useStore(), [no, setNo] = useState(false), today = ymd(new Date())
  if (!isComplete(profile)) return <Navigate to="/quiz" replace />
  if (!vestShown(profile)) return <Navigate to="/plan" replace />
  const p = profile, closed = vestClosed(p, health, today), kg = (x: number) => fmtWeight(roundVest(x, units), units), older = p.age >= 51
  return (
    <Screen title="Running with a vest" subtitle="An extra, never a must" action={<LinkButton to="/plan" size="sm" icon="back">Plan</LinkButton>}>
      {vest ? (
        <Card tone="hero"><VestThisWeek p={p} v={vest} today={today} /></Card>
      ) : closed ? (
        <Card><p>{closed}</p>
          {!ownsVest(p) && <><Button block className="mt-3" onClick={() => { setGear({ gear: [...gearOf(p), 'vest'] }); toast('Vest added to your equipment') }}>I have a vest</Button><BuyInfo gear="vest" /></>}</Card>
      ) : no ? (
        <Card><p role="status" className="font-semibold">Then leave the vest for now.</p><p className="mt-1 text-sm">Ask your doctor before you run with extra weight. Hills and leg workouts make your legs strong too.</p><Button variant="ghost" size="sm" className="mt-2" onClick={() => setNo(false)}>Back to the questions</Button></Card>
      ) : (
        <Card>
          <h2 className="text-lg font-bold">Is one of these true for you?</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">{ASK.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className="mt-4 grid gap-2"><Button block onClick={() => { setVest({ since: today }); toast('Vest running is on') }}>No, none of these. Turn it on</Button><Button block variant="secondary" onClick={() => setNo(true)}>Yes, or I am not sure</Button></div>
          <p className="mt-2 text-sm text-muted">We do not save your answer to these.</p>
        </Card>
      )}
      <Card>
        <h2 className="font-bold">The rules</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
          <li>Never heavier than {kg(vestMax(p))} for running{older ? `, or ${kg(vestMax(p, 'walk'))} for walking` : ''}. The vest itself counts too.</li>
          <li>Only a vest that sits tight. Never ankle or wrist weights, and no loose backpack.</li>
          <li>Never on race day, also not for the warm-up.</li>
          <li>Only on short, easy, flat runs.</li>
          <li>If you start to lean, stomp or slouch, take it off for that day.</li>
        </ul>
        <Why>Most health experts keep it under 10% of your body weight. We also stop at 20 lb (9 kg), because heavier loads put more stress on the shins, {older ? 'and at 5% for running from age 51. ' : ''}and we start light. These steps are our own careful choice. A sports doctor has not checked them yet.</Why>
      </Card>
      <Card><h2 className="font-bold">When to stop</h2><p className="mt-1 text-sm">{STOP}</p></Card>
      {vest && <div className="grid gap-2"><Button block variant="secondary" onClick={() => { setVest({ since: today }); toast('Back to week 1') }}>I took 2 weeks or more off: start again</Button><Button block variant="ghost" onClick={() => setVest(undefined)}>Turn it off</Button></div>}
    </Screen>
  )
}
