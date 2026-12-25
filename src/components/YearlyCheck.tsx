import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { steps } from '../data/quiz'
import { describe, isAnswered } from '../lib/answers'
import { startDate, yearlyDue } from '../lib/milestones'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Button, Card, LinkButton, Row } from './ui'

/** Shown first. The rest is one tap away, so the check stays short. */
const FIRST = ['goal', 'level', 'height', 'days', 'available', 'workMins', 'equipment', 'injuries', 'allergies', 'eats', 'diet', 'dislikes', 'tastes']
/** Once a year, on the first Sunday after the anniversary: their answers, and "Has anything changed?" */
export default function YearlyCheck() {
  const nav = useNavigate()
  const { sessions, logs, weights, planner, setPlanner, profile, units, unitsSet } = useStore()
  const [all, setAll] = useState(false)
  const s = { sessions, logs, weights, planner }, today = ymd(new Date()), year = yearlyDue(s, planner.asked, today)
  if (!year || !startDate(s)) return null
  const rows = steps.filter((x) => (!x.when || x.when(profile)) && isAnswered(x, profile, unitsSet) && (all || FIRST.includes(x.id)))
  return (
    <Card tone="hero">
      <h2 className="text-lg font-bold leading-snug">Has anything changed from these?</h2>
      <p className="mt-1 text-sm text-muted">You gave us these answers a while ago. Tap one to change it, and your whole plan updates.</p>
      <div className="mt-2 divide-y divide-line">{rows.map((x) => <Row key={x.id} title={x.title.replace(/\?$/, '')} value={describe(x, profile, units, unitsSet)} onClick={() => nav(`/quiz?edit=${x.id}`)} />)}</div>
      <LinkButton to="/story" block icon="trophy" className="mt-3">Look back on your whole story</LinkButton>
      {!all && <Button variant="ghost" size="sm" onClick={() => setAll(true)}>Show all my answers</Button>}
      <Button block className="mt-2" onClick={() => setPlanner((p) => ({ asked: { ...p.asked, [`year:${year}`]: today } }))}>These are right</Button>
    </Card>
  )
}
