import { Card, Screen } from '../components/ui'
import { EXERCISES } from '../data/exercises'

/** Only in development (/#/dev/demos): which exercises still need their own clip. */
export default function DemoCheck() {
  const kinds = [['search', 'No clip and no video'], ['youtube', 'Still on YouTube'], ['clip', 'Has its own clip']] as const
  return (
    <Screen title="Demo check">
      {kinds.map(([kind, label]) => {
        const list = EXERCISES.filter((e) => (e.demo?.type ?? 'search') === kind)
        return <Card key={kind}><h2 className="font-bold">{label}: {list.length}</h2><ul className="mt-2 list-disc pl-5 text-sm">{list.map((e) => <li key={e.id}>{e.name} <span className="text-muted">({e.id})</span></li>)}</ul></Card>
      })}
    </Screen>
  )
}
