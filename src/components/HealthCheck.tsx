import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { askFor, EMERGENCY, HEALTH, healthDue, type HealthId } from '../lib/health'
import { toast } from '../lib/toast'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { NOT_MEDICAL } from './NotMedical'
import { Button, Card, cx } from './ui'

/** Asked before the first workout. Any tick leads to "Talk to your doctor first". */
export default function HealthCheck({ minor, again, onOk, onClose }: { minor: boolean; /** show the questions, also when they answered before */ again?: boolean; onOk?: () => void; onClose: () => void }) {
  const { health, setHealth } = useStore()
  const today = ymd(new Date())
  const [picked, setPicked] = useState<HealthId[]>([]), [none, setNone] = useState(false)
  // someone who still has to ask goes straight to that page
  const [ask, setAsk] = useState(!again && !healthDue(health, today) && !!health?.see)
  const top = useRef<HTMLHeadingElement>(null), box = useRef<HTMLDivElement>(null)
  useEffect(() => { top.current?.focus(); box.current?.scrollTo({ top: 0 }) }, [ask])
  const next = () => {
    if (picked.length) { setHealth({ at: today, see: true }); setAsk(true); return }
    setHealth({ at: today, see: false }); onOk?.(); if (again) onClose()
  }
  const agreed = () => { setHealth({ at: health?.at ?? today, see: true, ok: today }); onOk?.(); if (again) onClose() }
  const later = () => { onClose(); toast('Your workout waits for you. Ask your doctor first.') }
  return createPortal(
    <div className="fixed inset-0 z-[90] safe-x flex flex-col bg-bg text-text" role="dialog" aria-modal="true" aria-label="Health check">
      <div className="flex items-center border-b border-line bg-surface px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button onClick={() => (ask && picked.length ? setAsk(false) : onClose())} className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-muted"><Icon name="back" size={18} />Back</button>
      </div>
      <div ref={box} className="mx-auto w-full max-w-xl flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {!ask ? (
          <>
            <h1 ref={top} tabIndex={-1} className="text-2xl font-extrabold outline-none">Is any of this true for you?</h1>
            <p className="text-sm text-muted">A quick check before you train. Tick all that fit.{minor && ' Go through it with a parent or guardian.'}</p>
            <div className="grid gap-2" role="group" aria-label="Health questions">
              {HEALTH.map((x) => <Tick key={x.id} on={picked.includes(x.id)} label={x.label} hint={x.hint} onClick={() => { setNone(false); setPicked(picked.includes(x.id) ? picked.filter((y) => y !== x.id) : [...picked, x.id]) }} />)}
              <Tick on={none} label="None of these" onClick={() => { setNone(!none); setPicked([]) }} />
            </div>
            <Button size="lg" block disabled={!none && !picked.length} onClick={next}>Continue</Button>
            <p className="text-sm text-muted">What you tick is not saved. We only remember if you should ask a doctor first.</p>
          </>
        ) : (
          <>
            <h1 ref={top} tabIndex={-1} className="text-2xl font-extrabold outline-none">Talk to your doctor first</h1>
            <p>This app cannot tell what is safe for you, but your doctor can. Most people can train, sometimes with a few changes.</p>
            <Card><h2 className="font-bold">What to ask</h2><ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">{askFor(picked).map((x) => <li key={x}>{x}</li>)}</ul></Card>
            {picked.includes('pregnant') && <Card><p className="text-sm">Do not follow a plan to lose weight while you are pregnant or breastfeeding, unless your doctor says so.</p></Card>}
            <p className="text-sm font-semibold">{EMERGENCY}</p>
            <div className="grid gap-2">
              <Button size="lg" block onClick={later}>I will ask my doctor first</Button>
              <Button variant="secondary" block onClick={agreed}>My doctor said it is OK</Button>
            </div>
            <p className="text-sm text-muted">Tell your doctor you plan to lift weights. Then follow their advice, also when this app says something else. We will not ask you to find your max.</p>
          </>
        )}
        <p className="text-sm text-muted">{NOT_MEDICAL}</p>
      </div>
    </div>, document.body)
}

function Tick({ on, label, hint, onClick }: { on: boolean; label: string; hint?: string; onClick: () => void }) {
  return (
    <button role="checkbox" aria-checked={on} onClick={onClick} className={cx('flex min-h-14 w-full items-center gap-3 rounded-2xl border p-3 text-left', on ? 'border-accent bg-accent/10' : 'border-line bg-surface')}>
      <span aria-hidden className={cx('flex size-7 shrink-0 items-center justify-center rounded-lg border-2', on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{on && <Icon name="check" size={16} />}</span>
      <span className="min-w-0"><span className="block font-semibold">{label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
    </button>
  )
}

/** On the Workout tab while they still have to ask. */
export function HealthWait() {
  const { health, setHealth } = useStore(), today = ymd(new Date())
  if (!health?.see || health.ok || healthDue(health, today)) return null
  return (
    <Card tone="hero">
      <h2 className="font-bold">Talk to your doctor first</h2>
      <p className="mt-1 text-sm">Something in your health check needs a doctor's OK. You can look around and plan your meals until then.</p>
      <Button size="sm" className="mt-3" onClick={() => { setHealth({ ...health, ok: today }); toast('Good. Follow what your doctor told you.') }}>My doctor said it is OK</Button>
    </Card>
  )
}
