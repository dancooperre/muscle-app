import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { isMinor } from '../lib/shakes'
import { firstBest, monthsAfter, startDate, type Badge } from '../lib/milestones'
import { liftHistory } from '../lib/records'
import { nickFor } from '../data/badgeart'
import { getExercise } from '../data/exercises'
import { fmtWeight } from '../lib/units'
import { useStore } from '../store'
import Confetti from './Confetti'
import { Medal, StoryLines, TrackBar, useBadges } from './badges'
import { Button } from './ui'

const RANK = { big: 2, medium: 1, small: 0 }
const PIECES = { small: 30, medium: 60, big: 160 }
/** Says congrats the moment a badge is earned: right after the workout, or when the app opens on an anniversary. */
export default function Celebrate() {
  const { pathname } = useLocation()
  const { done, prefs, badgesSeen, setBadgesSeen, sessions, help } = useStore()
  const training = Object.values(sessions).some((s) => s.gymOn && !s.finishedAt)
  const b = useBadges()
  const fresh = b.list.filter((x) => !badgesSeen?.includes(x.id))
  const quiet = !done || prefs.streaks === false || training || !help.asked || help.at !== undefined || !['/plan', '/workout', '/progress'].includes(pathname)
  if (quiet || !fresh.length) return null
  // several at once, for example for someone who trained before badges existed: the biggest one leads
  const top = [...fresh].sort((x, y) => RANK[y.size] - RANK[x.size] || (x.date < y.date ? 1 : -1))[0]
  return <Party key={top.id} top={top} others={fresh.filter((x) => x !== top)} b={b} onClose={() => setBadgesSeen(b.list.map((x) => x.id))} />
}

function Party({ top, others, b, onClose }: { top: Badge; others: Badge[]; b: ReturnType<typeof useBadges>; onClose: () => void }) {
  const { profile, units } = useStore(), nav = useNavigate()
  const box = useRef<HTMLDivElement>(null), [shared, setShared] = useState(false)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    box.current?.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); back?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const months = top.kind === 'time' ? Number(top.id.split(':')[1]) : 0, start = startDate(b.source)
  const best = top.kind === 'best' ? firstBest(liftHistory(b.source.sessions, b.source.logs, b.source.typedMax)) : undefined
  // sharing is for adults, and only sends the words they see here
  const canShare = !isMinor(profile) && top.size === 'big' && typeof navigator.share === 'function'
  const share = () => navigator.share({ text: `${top.name}. ${top.text}` }).then(() => setShared(true)).catch(() => undefined)
  return createPortal(
    <div className="safe-x fixed inset-0 z-[120] overflow-y-auto bg-bg">
      <Confetti pieces={PIECES[top.size]} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="badge-name" className="rise relative mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-8 outline-none">
        <div className="text-center">
          <Medal badge={top} large />
          <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-accent">New badge</p>
          <h1 id="badge-name" className={top.size === 'big' ? 'mt-1 text-4xl font-extrabold tracking-tight' : 'mt-1 text-2xl font-extrabold'}>{top.name}</h1>
          {nickFor(top.id) && <p className="text-lg font-semibold text-muted">{nickFor(top.id)}</p>}
          <p className="mt-2">{top.text}</p>
          {best && <p className="mt-2 text-lg font-bold">{best.was.kg > 0 ? `${fmtWeight(best.was.kg, units)} × ` : ''}{best.was.reps} <span className="font-normal text-muted">to</span> <span className="text-accent">{best.now.kg > 0 ? `${fmtWeight(best.now.kg, units)} × ` : ''}{best.now.reps}</span> <span className="text-sm font-normal text-muted">on {getExercise(best.exId).name}</span></p>}
        </div>
        {months >= 6 && start && <div className="rounded-3xl border border-line bg-surface p-4"><h2 className="mb-2 font-bold">Your story so far</h2><StoryLines from={start} to={top.date > monthsAfter(start, months) ? top.date : monthsAfter(start, months)} />{months >= 12 && <Button variant="secondary" block className="mt-3" onClick={() => { onClose(); nav('/story') }}>See my whole story</Button>}</div>}
        {others.length > 0 && <p className="text-center text-sm">You also earned: {others.map((x) => x.name).join(', ')}.</p>}
        <div className="rounded-3xl border border-line bg-surface p-4"><TrackBar track={b.workouts} title="Next up" /></div>
        <div className="grid gap-2">
          <Button size="lg" block onClick={onClose}>Keep going</Button>
          {canShare && <Button variant="secondary" block onClick={share}>{shared ? 'Shared' : 'Share it'}</Button>}
        </div>
      </div>
    </div>, document.body)
}
