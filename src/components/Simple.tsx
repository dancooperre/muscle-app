import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { shownAsk, type Part } from '../lib/simple'
import type { Profile } from '../lib/types'
import { isMinor } from '../lib/shakes'
import { useStore } from '../store'
import { AbsButton } from './AbsButton'
import ActivityLogCard from './ActivityLogCard'
import DayCheckCard from './DayCheckCard'
import { Sheet } from './food'
import Icon, { type IconName } from './Icon'
import { Button, Card, cx } from './ui'

// The pieces of the simple layout (lib/simple.ts): one line that opens, questions one at a time, and one + for everything they log.

/** One quiet line. What is behind it shows after a tap. */
const opened = new Set<string>()
export function Fold({ title, note, icon, keep, help, start = false, children }: { title: string; note?: string; icon?: IconName; /** a name, to be open again after they come back */ keep?: string; /** its name in Help */ help?: string; /** open from the start, when it is the only one */ start?: boolean; children: ReactNode }) {
  const [open, setNow] = useState(start || (!!keep && opened.has(keep)))
  const setOpen = (on: boolean) => { if (keep) { if (on) opened.add(keep); else opened.delete(keep) } setNow(on) }
  return (
    <div data-help={help}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 text-left">
        {icon && <Icon name={icon} size={20} className="shrink-0 text-accent" />}
        <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span>{note && <span className="block text-sm text-muted">{note}</span>}</span>
        <Icon name={open ? 'up' : 'down'} size={18} className="shrink-0 text-muted" />
      </button>
      {open && <div className="rise mt-3 space-y-4">{children}</div>}
    </div>
  )
}

/** Everything that waits for an answer, behind one line with a count. Each card decides by itself if it has something to ask. */
export function Inbox({ children }: { children: ReactNode[] }) {
  const box = useRef<HTMLDivElement>(null), [full, setFull] = useState<number[]>([]), [open, setOpen] = useState(false), [at, setAt] = useState(0)
  useEffect(() => {
    const el = box.current!
    const look = () => { const now = [...el.children].flatMap((c, i) => (c.childElementCount ? [i] : [])); setFull((was) => (was.join() === now.join() ? was : now)) }
    look()
    const o = new MutationObserver(look)
    o.observe(el, { childList: true, subtree: true })
    return () => o.disconnect()
  }, [])
  const now = shownAsk(full, at)
  return (
    <section aria-label="Needs your answer" data-help="inbox" className={cx(!full.length && 'hidden')}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-accent/40 bg-surface px-4 py-2 text-left">
        <Icon name="bell" size={20} className="shrink-0 text-accent" />
        <span className="flex-1 font-semibold">Needs your answer</span>
        <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-accent px-2 text-sm font-bold text-accent-ink">{full.length}</span>
        <Icon name={open ? 'up' : 'down'} size={18} className="shrink-0 text-muted" />
      </button>
      <div ref={box} className={cx(open && full.length > 0 && 'mt-3')}>{children.map((c, i) => <div key={i} className={cx('space-y-4', !(open && i === now) && 'hidden')}>{c}</div>)}</div>
      {open && full.length > 1 && <Button variant="ghost" size="sm" block className="mt-1" onClick={() => setAt((at % full.length) + 1)}>Later, show me the next one</Button>}
    </section>
  )
}

/** The parts of a tab, as buttons at the top. */
export function PartBar({ parts, now, onPick }: { parts: readonly Part[]; now: string; onPick: (id: string) => void }) {
  return (
    <div role="group" aria-label="Parts of this page" className="grid grid-cols-4 gap-2">{parts.map((x) => (
      <button key={x.id} type="button" aria-pressed={x.id === now} onClick={() => onPick(x.id)} className={cx('flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border px-0.5 py-2 text-xs font-semibold min-[23rem]:text-sm active:scale-[.97]', x.id === now ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface')}>
        <Icon name={x.icon} size={20} /><span className="max-w-full break-words">{x.label}</span>
      </button>
    ))}</div>
  )
}
/** A page with nothing on it yet: a small picture, one line and one button. */
export function Empty({ icon, text, children }: { icon: IconName; text: string; children?: ReactNode }) {
  return <Card className="flex flex-col items-center gap-3 py-6! text-center"><span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-surface2 text-accent"><Icon name={icon} size={30} /></span><p className="max-w-64 font-semibold">{text}</p>{children}</Card>
}
/** The buttons of a page that is only a way in: tap one, and that part opens on its own. */
export function Tiles({ parts, onPick }: { parts: readonly Part[]; onPick: (id: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">{parts.map((x) => (
      <button key={x.id} type="button" onClick={() => onPick(x.id)} className="flex min-h-18 min-w-0 items-center gap-2.5 rounded-2xl border border-line bg-surface px-2.5 py-2 text-left active:scale-[.97]">
        <Icon name={x.icon} size={22} className="shrink-0 text-accent" /><span className="min-w-0"><span className="block text-[.95rem] font-bold">{x.label}</span>{x.note && <span className="block text-xs text-muted">{x.note}</span>}</span>
      </button>
    ))}</div>
  )
}

function Big({ icon, title, note, onClick }: { icon: IconName; title: string; note?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-16 w-full items-center gap-4 rounded-3xl border border-line bg-surface px-4 py-3 text-left active:scale-[.98]">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-surface2 text-accent"><Icon name={icon} size={22} /></span>
      <span className="min-w-0 flex-1"><span className="block text-lg font-bold">{title}</span>{note && <span className="block text-sm text-muted">{note}</span>}</span>
      <Icon name="chevron" size={18} className="shrink-0 text-muted" />
    </button>
  )
}

type Step = 'menu' | 'food' | 'workout' | 'log' | 'sleep'
/** The one + button: Food, Workout, Weight or Sleep. */
export function AddButton({ p, workout }: { p: Profile; workout: boolean }) {
  const [step, setStep] = useState<Step>(), go = useNavigate(), dayCheck = useStore((s) => s.prefs.dayCheck !== false)
  const close = () => setStep(undefined), to = (path: string) => { close(); void go(path) }
  return (
    <>
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 z-20 mx-auto flex max-w-md justify-end px-4 md:max-w-3xl" style={{ bottom: 'calc(var(--tab-h) + env(safe-area-inset-bottom) + 0.75rem)' }}>
          <button type="button" aria-label="Add something" data-help="plus" onClick={() => setStep('menu')} className="pointer-events-auto flex size-14 items-center justify-center rounded-full bg-accent text-accent-ink shadow-[var(--glow)] active:scale-95"><Icon name="plus" size={28} /></button>
        </div>, document.body)}
      {step && createPortal(
        <Sheet key={step} title={{ menu: 'What do you want to add?', food: 'Add food', workout: 'Add a workout', log: 'Log a workout or sport', sleep: 'Sleep and how you feel' }[step]} onClose={() => setStep(step === 'food' || step === 'workout' ? 'menu' : step === 'log' ? 'workout' : undefined)}>
          {step === 'menu' && <>
            <Big icon="eat" title="Food" note="A meal, a snack, a drink or a shake" onClick={() => setStep('food')} />
            <Big icon="workout" title="Workout" note="Something you did, or quick abs" onClick={() => setStep('workout')} />
            <Big icon="progress" title="Weight and more" note={isMinor(p) ? 'And other numbers your scale shows' : 'Body fat, muscle, BMI and other scale numbers'} onClick={() => to('/scale?from=plan')} />
            {dayCheck && <Big icon="moon" title="Sleep" note="And how sore you are" onClick={() => setStep('sleep')} />}
          </>}
          {step === 'food' && <>
            <Big icon="barcode" title="Scan a food" onClick={() => to('/scan')} />
            <Big icon="eat" title="Meal" onClick={() => to('/meal')} />
            <Big icon="plus" title="Snack or dessert" onClick={() => to('/snacks')} />
            {!isMinor(p) && <Big icon="plus" title="Drink or one food" onClick={() => to('/log')} />}
            <Big icon="bolt" title="Shake" onClick={() => to('/shake')} />
          </>}
          {step === 'workout' && <>
            <Big icon="workout" title="Use my own workout" note="Pick a day and type what you will do" onClick={() => to('/day')} />
            <Big icon="edit" title="Log a workout or sport" note="Something you did outside this plan" onClick={() => setStep('log')} />
            <Card><AbsButton /><p className="mt-2 text-center text-sm text-muted">Starts right away, no equipment.</p></Card>
          </>}
          {step === 'log' && <ActivityLogCard onSaved={close} />}
          {step === 'sleep' && <><DayCheckCard workout={workout} /><Button block onClick={close}>Done</Button></>}
        </Sheet>, document.body)}
    </>
  )
}
