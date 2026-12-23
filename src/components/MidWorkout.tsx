import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { fmtMinutes, type Layout } from '../lib/blocks'
import { MORE_MINUTES, droppedSeconds, endPlan, moreFor, type More, type MoreCtx } from '../lib/midway'
import { MANY_SETS } from '../lib/another'
import type { SessionLog } from '../lib/session'
import { Sheet } from './food'
import { Button, Chip, Why, cx } from './ui'

const choice = 'min-h-16 w-full rounded-2xl border bg-surface px-4 py-3 text-left active:scale-[.99]'
function Choice({ title, text, best, onClick }: { title: string; text: string; best?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx(choice, best ? 'border-accent' : 'border-line')}>
      <span className="block text-lg font-bold">{title}</span><span className="block text-sm text-muted">{text}</span>
    </button>
  )
}

/** Stop before everything is done, without losing the cool-down or anything that was logged. */
export function EndSheet({ session, layout, gym, onRow, onCool, onFinish, onLater, onMore, onClose }: {
  session: SessionLog; layout: Layout
  /** finishing one rotation first only makes sense when the app leads the way */
  gym: boolean
  onRow: () => void; onCool: () => void; onFinish: () => void; onLater: () => void; onMore: () => void; onClose: () => void
}) {
  const p = useMemo(() => endPlan(session, layout), [session, layout])
  const then = p.cool ? 'then the cool-down' : 'then you are done'
  return createPortal(
    <Sheet title="End early?" onClose={onClose}>
      {p.sets === 0 ? (
        <>
          <p>You have not logged a set yet. Your workout stays here for when you are ready.</p>
          <Button size="lg" block onClick={onLater}>Stop for now</Button>
        </>
      ) : (
        <>
          <p>You did {p.sets} of {p.planned} sets, and they are saved. This counts as today's workout.</p>
          <div className="grid gap-3">
            {gym && p.row && <Choice title={p.row.rotation ? 'Finish this rotation first' : 'Finish this exercise first'} text={`${then[0].toUpperCase()}${then.slice(1)}. About ${fmtMinutes(p.row.sec)}.`} onClick={onRow} />}
            {p.cool && <Choice best title="Go to the cool-down" text={`About ${fmtMinutes(p.cool.sec)}, then you are done.`} onClick={onCool} />}
            <Choice best={!p.cool} title="Finish now" text="Stop here and see your results." onClick={onFinish} />
          </div>
          <Why>What you leave out is dropped for today. It never counts as missed, and it does not lower your next weights.</Why>
        </>
      )}
      <Button variant="secondary" block onClick={onClose}>Keep going</Button>
      <Button variant="ghost" block onClick={onMore}>I want more time instead</Button>
    </Sheet>, document.body)
}

/** Make a workout longer while it is going. */
export function MoreSheet({ session, layout, ctx, onAdd, onPick, onBack, onClose }: {
  session: SessionLog; layout: Layout; ctx: MoreCtx
  onAdd: (m: More) => void; onPick: () => void
  /** bring back what they left out when they ended early */
  onBack: () => void; onClose: () => void
}) {
  const [mins, setMins] = useState(10)
  const list = useMemo(() => moreFor(session, layout, mins, ctx), [session, layout, mins, ctx])
  const back = droppedSeconds(session, layout)
  const sets = (m: More) => m.day.session.exercises.reduce((n, e) => n + e.plan.length, 0)
  return createPortal(
    <Sheet title="Add time" onClose={onClose}>
      {back > 0 && <Choice best title="Go back to what you left out" text={`About ${fmtMinutes(back)}.`} onClick={onBack} />}
      <p className="font-semibold">How much longer do you have?</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-2" role="group" aria-label="Extra minutes">
        {MORE_MINUTES.map((n) => <Chip key={n} className="whitespace-nowrap px-2!" on={n === mins} onClick={() => setMins(n)}>+{n} min</Chip>)}
      </div>
      <div className="space-y-3" aria-live="polite">
        {list.map((m, i) => (
          <div key={m.id} className={cx('rounded-2xl border bg-surface p-4', i === 0 && !back ? 'border-accent' : 'border-line')}>
            <p className="text-lg font-bold">{m.id === 'rounds' ? 'More of the same' : 'New exercises'}</p>
            <ul className="mt-1 space-y-1 text-sm">{m.lines.map((x) => <li key={x}>{x}</li>)}</ul>
            {sets(m) > MANY_SETS && <p className="mt-1 text-sm text-muted">That makes {sets(m)} sets today. Stop when your reps drop.</p>}
            <Button block className="mt-3" variant={i === 0 && !back ? 'primary' : 'secondary'} aria-label={`${m.id === 'rounds' ? 'Add more of the same' : 'Add new exercises'}, about ${fmtMinutes(m.sec)}`} onClick={() => onAdd(m)}>Add about {fmtMinutes(m.sec)}</Button>
          </div>
        ))}
        {!list.length && <p className="text-sm text-muted">You already have the most sets we would plan. You can still pick exercises yourself.</p>}
      </div>
      <Button variant="secondary" block onClick={onPick}>Pick exercises myself</Button>
      {ctx.easy && <p className="text-sm text-muted">Today is lighter on purpose, so a little extra is plenty.</p>}
      <Why>More of the same adds rounds to what is still to come, up to 5 sets for each exercise. New exercises are smaller ones for the muscles you train today, before your cool-down. Extra sets never hold back your next weight.</Why>
    </Sheet>, document.body)
}
