import { NavLink } from 'react-router-dom'
import Icon, { type IconName } from './Icon'

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: '/plan', label: 'Plan', icon: 'plan' },
  { to: '/workout', label: 'Workout', icon: 'workout' },
  { to: '/eat', label: 'Eat', icon: 'eat' },
  { to: '/progress', label: 'Progress', icon: 'progress' },
  { to: '/more', label: 'More', icon: 'more' },
]

export default function TabBar() {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 backdrop-blur-xl" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="mx-auto flex h-[var(--tab-h)] max-w-md md:max-w-3xl">
        {tabs.map((t) => (
          <li key={t.to} className="flex-1">
            <NavLink to={t.to} className={({ isActive }) => `relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${isActive ? 'text-accent' : 'text-muted'}`}>
              {({ isActive }) => (
                <>
                  {isActive && <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />}
                  <Icon name={t.icon} size={22} strokeWidth={isActive ? 2.4 : 2} />
                  {t.label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
