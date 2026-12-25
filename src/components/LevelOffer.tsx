import { useMemo, useState } from 'react'
import { levelOffer, levelRows, stayUntil } from '../lib/levelup'
import { LEVEL_INFO, effectiveTrainingDays } from '../lib/plan'
import { isMinor } from '../lib/shakes'
import { defaultTimes } from '../lib/timeset'
import { targetsFor } from '../lib/tuning'
import type { Level, Profile } from '../lib/types'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import Compare, { type Line } from './Compare'
import { Button, Card, Why } from './ui'

/** "Ready for the next level?" On Progress and in the Sunday check-in. Nothing changes before they say yes. */
export default function LevelOffer({ p }: { p: Profile }) {
  const s = useStore(), { sessions, logs, typedMax, programStart, tuning, food, prefs, customPlan } = s, today = ymd(new Date())
  const offer = useMemo(() => levelOffer(p, { sessions, logs, typedMax, programStart, tuning }, today), [p, sessions, logs, typedMax, programStart, tuning, today])
  const [moved, setMoved] = useState<{ from: Level; tuning: typeof tuning }>()
  if (moved) return (
    <Card tone="hero"><p role="status" className="font-bold">You are on {LEVEL_INFO[p.level].label} now. Your next workouts follow it.</p>
      <Button size="sm" variant="ghost" icon="undo" className="mt-2" onClick={() => { s.setTuning(moved.tuning, { level: moved.from }); setMoved(undefined) }}>Undo</Button></Card>
  )
  if (!offer) return null
  const name = LEVEL_INFO[offer.to].label, words = isMinor(p) || !!food.hideNumbers, a = targetsFor(p, tuning, today), b = targetsFor({ ...p, level: offer.to }, tuning, today), same = a.kcal === b.kcal && a.protein === b.protein
  const rows: Line[] = [...levelRows(p, offer.to, defaultTimes(p).workout, effectiveTrainingDays(p), { rotate: prefs.rotate !== false, own: !!customPlan }), ...(words || same ? [] : [['Calories', a.kcal.toLocaleString(), b.kcal.toLocaleString()], ['Protein', `${a.protein} g`, `${b.protein} g`]] as Line[])]
  return (
    <Card help="level-up">
      <h2 className="text-lg font-bold leading-snug">{offer.why === 'ready' ? `You are ready for ${name}` : 'Ready for the next level?'}</h2>
      <p className="mt-1 text-sm">{offer.text}</p>
      <h3 className="mt-4 font-bold">What changes in your training</h3>
      <Compare rows={rows} />
      {customPlan && <p className="mt-2 text-sm">Your own plan keeps its exercises and days.</p>}
      <h3 className="mt-4 font-bold">What changes in your eating</h3>
      <p className="mt-1 text-sm">{words ? 'Nothing you have to do. Harder workouts can make you hungrier, so eat more on those days, and have protein with every meal.' : same ? 'Your calories and protein stay the same. Harder workouts can make you hungrier. If your weight stops moving the way you want, the Sunday check offers a change.' : 'Your new numbers are in the table.'}</p>
      <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-2">
        <Button onClick={() => { setMoved({ from: p.level, tuning }); s.setAnswer('level', offer.to) }}>Move to {name}</Button>
        <Button variant="secondary" onClick={() => s.setTuning({ ...tuning, quiet: { ...tuning.quiet, level: stayUntil(offer, today) } })}>Stay on {LEVEL_INFO[p.level].label}</Button>
      </div>
      <Why>We look at how long you have trained on this level, how many workouts you logged, and how much stronger your big lifts got. We also ask when your big lifts have not moved for 3 weeks. Staying is fine too: people grow well on every level.</Why>
    </Card>
  )
}
