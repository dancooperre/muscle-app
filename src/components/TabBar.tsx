import { NavLink } from 'react-router-dom'

const tabs = [
  { to: '/plan', label: 'Plan', icon: '📋' },
  { to: '/workout', label: 'Workout', icon: '🏋️' },
  { to: '/eat', label: 'Eat', icon: '🥛' },
  { to: '/progress', label: 'Progress', icon: '📈' },
  { to: '/more', label: 'More', icon: '⚙️' },
]

export default function TabBar() {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="mx-auto flex max-w-md">
        {tabs.map((t) => (
          <li key={t.to} className="flex-1">
            <NavLink
              to={t.to}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${isActive ? 'font-semibold text-accent' : 'text-muted'}`
              }
            >
              <span aria-hidden className="text-lg leading-none">{t.icon}</span>
              {t.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
