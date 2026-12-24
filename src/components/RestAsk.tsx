import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { dayCap } from '../lib/another'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import ActivityLogCard from './ActivityLogCard'
import { Button, Why } from './ui'

/**
 * On a day off: "Do you want to work out today?" (Dan, December 24, 2026). "Just relax" is kept as rest for that day.
 * `onTrain` is what yes does on a holiday. On a normal rest day it is an extra workout for rested muscles, and the week stays the same.
 */
export default function RestAsk({ p, date, next, onTrain, children }: { p: Profile; date: string; /** the next workout of this week, for ages with one workout a day */ next?: string; onTrain?: () => void; children?: ReactNode }) {
  const { planner, setPlanner, moveWorkout } = useStore(), nav = useNavigate(), [open, setOpen] = useState(false)
  const key = `rest:${date}`, resting = !!planner.asked[key], extra = dayCap(p) > 1
  const answer = (rest: boolean) => setPlanner((x) => ({ asked: { ...Object.fromEntries(Object.entries(x.asked).filter(([k]) => !k.startsWith('rest:'))), ...(rest ? { [key]: date } : {}) } }))
  const train = () => {
    if (onTrain) return onTrain()
    if (!extra && next) moveWorkout(next, date)
    nav('/workout', { state: { train: extra ? date : undefined } })
  }
  if (open) return <div className="mt-3"><ActivityLogCard lifting onSaved={() => setOpen(false)} /></div>
  if (resting) return (
    <div className="mt-3" role="status">
      <p className="font-semibold">Enjoy your rest.</p>
      <p className="text-sm text-muted">Relax and have a good time with your family. Muscle grows on days like this, and nothing counts as missed.</p>
      <Button size="sm" variant="ghost" className="mt-1" onClick={() => answer(false)}>I changed my mind</Button>
    </div>
  )
  const yes = !!onTrain || extra || !!next
  return (
    <div className="mt-3" role="group" aria-label="Do you want to work out today?">
      <p className="font-semibold">Do you want to work out today?</p>
      <div className="mt-2 grid gap-2">
        {yes && <Button block onClick={train}>Yes, I just want to train</Button>}
        <Button block variant="secondary" onClick={() => answer(true)}>No, I want to relax and hang with my family</Button>
        <Button block size="sm" variant="ghost" onClick={() => setOpen(true)}>I already worked out, add it</Button>
      </div>
      {children}
      {yes && !onTrain && <Why>{extra ? 'You get a smaller workout for muscles that are rested. The rest of your week stays the same.' : 'Your next workout moves to today, and its own day becomes a rest day.'}</Why>}
    </div>
  )
}
