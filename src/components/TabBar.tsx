import { NavLink, useLocation } from 'react-router-dom'
import Icon, { type IconName } from './Icon'

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: '/plan', label: 'Plan', icon: 'plan' },
  { to: '/workout', label: 'Workout', icon: 'workout' },
  { to: '/eat', label: 'Eat', icon: 'eat' },
  { to: '/progress', label: 'Progress', icon: 'progress' },
  { to: '/more', label: 'More', icon: 'more' },
]

/** Pages that belong to a tab without being its first page. */
const UNDER: Record<string, string> = { '/shake': '/eat', '/shopping': '/eat', '/log': '/eat', '/scan': '/eat', '/compare': '/eat', '/recipes': '/eat', '/ahead': '/eat', '/credits': '/more', '/exercises': '/workout', '/body': '/progress' }

export default function TabBar() {
  const { pathname } = useLocation()
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 backdrop-blur-xl" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="mx-auto flex h-[var(--tab-h)] max-w-md md:max-w-3xl">
        {tabs.map((t) => (
          <li key={t.to} className="flex-1">
            <NavLink to={t.to} aria-current={UNDER[pathname] === t.to ? 'page' : undefined} className={({ isActive: at }) => { const isActive = at || UNDER[pathname] === t.to; return `relative flex h-full flex-col items-center justify-center gap-1 text-xs font-semibold transition ${isActive ? 'text-accent' : 'text-muted'}` }}>
              {({ isActive: at }) => { const isActive = at || UNDER[pathname] === t.to; return (
                <>
                  {isActive && <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}
                  <Icon name={t.icon} size={22} strokeWidth={isActive ? 2.4 : 2} />
                  {t.label}
                </>
              ) }}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
