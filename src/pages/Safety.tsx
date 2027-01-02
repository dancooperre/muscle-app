import { useState } from 'react'
import HealthCheck from '../components/HealthCheck'
import { NOT_MEDICAL } from '../components/NotMedical'
import { Button, btn, Card, LinkButton, Screen } from '../components/ui'
import { SUPPORT_EMAIL, TERMS_URL } from '../data/legal'
import { EMERGENCY, HEALTH, STOP_SIGNS } from '../lib/health'
import { toast } from '../lib/toast'
import { parseYmd } from '../lib/week'
import { isComplete, useStore } from '../store'

const DAY = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
const List = ({ items }: { items: readonly string[] }) => <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">{items.map((x) => <li key={x}>{x}</li>)}</ul>

/** Not medical advice, who should ask a doctor, when to stop, and the place for the terms and the support email. */
export default function Safety() {
  const { health, profile: p } = useStore()
  const [open, setOpen] = useState(false)
  return (
    <Screen title="Health and safety" action={<LinkButton to="/more?part=help" size="sm" icon="back">Settings</LinkButton>}>
      <Card tone="hero"><h2 className="font-bold">Not medical advice</h2><p className="mt-1 text-sm">{NOT_MEDICAL} It is not a medical device, and it does not find or treat any illness. Its numbers are estimates.</p></Card>
      <Card><h2 className="font-bold">Talk to a doctor before you train if you have</h2><List items={HEALTH.map((x) => x.label.replace(/^A doctor told me/, 'A doctor who told you'))} />
        {isComplete(p) && <><p className="mt-3 text-sm text-muted">{health ? `Your last health check: ${DAY.format(parseYmd(health.at))}. ${!health.see ? 'Nothing to ask a doctor about.' : health.ok ? 'Your doctor said it is OK.' : 'Ask your doctor before you train.'}` : 'You have not done the health check yet.'}</p>
          <Button variant="secondary" block className="mt-3" onClick={() => setOpen(true)}>{health ? 'Something changed? Do it again' : 'Do the health check'}</Button></>}
      </Card>
      <Card><h2 className="font-bold">Stop right away when you feel</h2><List items={STOP_SIGNS} /><p className="mt-3 text-sm font-semibold">{EMERGENCY}</p></Card>
      <Card><h2 className="font-bold">Food and allergies</h2><p className="mt-1 text-sm">We leave out what you tell us, but we can miss things, and recipes on packages change. Always read the label. Ask a doctor or dietitian before you change what you eat a lot, when you are ill, or when eating feels hard.</p></Card>
      <Card><h2 className="font-bold">Under 18</h2><p className="mt-1 text-sm">Use the app together with a parent or guardian. Learn new lifts with a coach or another trained adult next to you.</p></Card>
      <Card><h2 className="font-bold">Terms of Use</h2>{TERMS_URL ? <a className={btn('secondary', 'md', true)} href={TERMS_URL}>Read the terms</a> : <p className="mt-1 text-sm text-muted">Not ready yet. They will be here before the app leaves testing.</p>}</Card>
      <Card><h2 className="font-bold">Contact</h2><p className="mt-1 text-sm text-muted">{SUPPORT_EMAIL ? <a className="font-semibold text-accent underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> : 'A support email is not ready yet. It will be here before the app leaves testing.'}</p></Card>
      <a className={btn('secondary', 'md', true)} href="privacy.html">Privacy policy</a>
      {open && <HealthCheck minor={(p.age ?? 0) < 18} again onOk={() => toast('Your health check is saved.')} onClose={() => setOpen(false)} />}
    </Screen>
  )
}
