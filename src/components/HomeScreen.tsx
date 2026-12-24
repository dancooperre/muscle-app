import { installInfo } from '../lib/pwa'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { Button, Card, LinkButton } from './ui'

/** Once, when the app is on the home screen: see your progress without opening it. */
export function HomeAsk() {
  const { prefs, planner, setPlanner } = useStore()
  if (!installInfo().standalone || prefs.glance !== undefined || planner.asked.homescreen) return null
  const seen = () => setPlanner((x) => ({ asked: { ...x.asked, homescreen: ymd(new Date()) } }))
  return (
    <Card tone="hero">
      <h2 className="font-bold">See your streak without opening the app</h2>
      <p className="mt-1 text-sm text-muted">Put your streak and what is left today, like lunch or your shake, on your phone itself. It takes a minute.</p>
      <div className="mt-3 flex flex-wrap gap-2"><LinkButton to="/home-screen" variant="primary" size="sm" onClick={seen}>Show me how</LinkButton><Button size="sm" variant="ghost" onClick={seen}>Not now</Button></div>
    </Card>
  )
}
