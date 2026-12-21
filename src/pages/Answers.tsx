import { useNavigate } from 'react-router-dom'
import { steps } from '../data/quiz'
import { useStore } from '../store'
import { describe, sectionOf } from '../lib/answers'
import { Card, Screen, SectionTitle, Row, LinkButton } from '../components/ui'

/** Every quiz answer in one list. Tap a row to change just that answer. */
export default function Answers() {
  const nav = useNavigate()
  const { profile, units, unitsSet } = useStore()
  const visible = steps.filter((s) => !s.when || s.when(profile))
  const sections = [...new Set(visible.map((s) => sectionOf(s.id)))]
  return (
    <Screen kicker="Settings" title="Your answers" subtitle="Tap an answer to change it. Your plan updates right away."
      action={<LinkButton to="/more" variant="secondary" size="sm">Done</LinkButton>}>
      {sections.map((sec) => (
        <div key={sec}>
          <SectionTitle>{sec}</SectionTitle>
          <Card className="divide-y divide-line py-1!">
            {visible.filter((s) => sectionOf(s.id) === sec).map((s) => (
              <Row key={s.id} title={s.title.replace(/\?$/, '')} value={describe(s, profile, units, unitsSet)} onClick={() => nav(`/quiz?edit=${s.id}`)} />
            ))}
          </Card>
        </div>
      ))}
    </Screen>
  )
}
