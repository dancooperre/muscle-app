import { Link, useLocation } from 'react-router-dom'
import Icon from './Icon'
import { STEP } from '../lib/simple'
import { TABS } from '../data/tabs'

/** Pages that belong to a tab without being its first page. */
const UNDER: Record<string, string> = { '/shake': '/eat', '/shopping': '/eat', '/log': '/eat', '/meal': '/eat', '/scan': '/eat', '/compare': '/eat', '/recipes': '/eat', '/ahead': '/eat', '/family': '/eat', '/credits': '/more', '/checks': '/more', '/help': '/more', '/answers': '/more', '/checkin': '/plan', '/calendar': '/plan', '/mine': '/workout', '/day': '/workout', '/workouts': '/workout', '/maxes': '/workout', '/abs': '/workout', '/body': '/progress' }

export default function TabBar() {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 backdrop-blur-xl" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="mx-auto flex h-[var(--tab-h)] max-w-md md:max-w-3xl">
        {TABS.filter((t) => !STEP.tabs || t.to !== '/more').map((t) => {
          const on = pathname === t.to || pathname.startsWith(`${t.to}/`) || UNDER[pathname] === t.to
          return (
            <li key={t.to} className="min-w-11 flex-auto">
              <Link to={t.to} aria-current={on ? 'page' : undefined} className={`relative flex h-full flex-col items-center justify-center gap-1 text-[min(.75rem,3vw)] font-semibold transition ${on ? 'text-accent' : 'text-muted'}`}>
                {on && <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}
                <Icon name={t.icon} size={22} strokeWidth={on ? 2.4 : 2} />
                {t.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
