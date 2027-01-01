import { useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import Icon from '../components/Icon'
import InstallCard from '../components/InstallCard'
import WeekFile from '../components/WeekFile'
import { Button, Card, LinkButton, Screen, SectionTitle } from '../components/ui'
import { weekDays } from '../lib/daytarget'
import { allowGlance, glanceKind, stopGlance } from '../lib/glance'
import { installInfo } from '../lib/pwa'
import type { Profile } from '../lib/types'
import { useGlance } from '../lib/useGlance'
import { parseYmd, weekKey } from '../lib/week'
import { isComplete, useStore } from '../store'

export default function HomeScreen() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Ways p={profile} /> : <Navigate to="/quiz" replace />
}

const Steps = ({ children }: { children: ReactNode[] }) => <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">{children.map((c, i) => <li key={i}>{c}</li>)}</ol>

/** What a phone lets a web app show outside itself, for this phone, with honest words about the rest. */
function Ways({ p }: { p: Profile }) {
  const s = useStore(), { today, cards, left } = useGlance(p), kind = glanceKind(), { ios, android, standalone } = installInfo()
  const [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const card = cards[today], on = !!s.prefs.glance && 'Notification' in window && Notification.permission === 'granted'
  const days = weekDays(s, p, weekKey(parseYmd(today)), today).days.filter((d) => d.date >= today)
  const start = async () => {
    setBusy(true)
    const ok = await allowGlance()
    if (ok) s.setPrefs({ glance: true })
    setMsg(ok ? (kind === 'card' ? 'Done. Swipe down from the top of your phone to see it.' : 'Done. Go to your home screen and look at the app icon.') : 'Your phone did not allow it. You can switch it on in your phone settings, under notifications.')
    setBusy(false)
  }
  const stop = () => { s.setPrefs({ glance: false }); void stopGlance(); setMsg('Switched off.') }
  return (
    <Screen title="On your home screen" kicker="Without opening the app" action={<LinkButton to="/plan" size="sm" icon="back">Plan</LinkButton>}>
      <div data-help="home-screen" className="space-y-4">
        {!standalone && <InstallCard always />}

        {kind !== 'none' && kind !== 'install' && (
          <Card tone="hero">
            <h2 className="text-lg font-bold">{kind === 'card' ? 'A card for today' : 'A number on the app icon'}</h2>
            <p className="mt-1 text-sm text-muted">{kind === 'card' ? 'It stays in your notifications, without a sound, and changes when you log something. Two buttons take you to your food or your workout.' : 'It counts what is left today: your workout, each meal and your shake. All done, and the number is gone.'}</p>
            {kind === 'card' ? card && (
              <div aria-label="What it looks like" role="group" className="mt-3 flex items-start gap-3 rounded-2xl border border-line bg-surface p-3">
                <img src="logo-v2-192.png" alt="" className="size-10 rounded-xl" /><div className="min-w-0 text-sm"><p className="font-bold">{card.title}</p><p className="text-muted">{card.body}</p></div>
              </div>
            ) : (
              <div className="mt-3 flex items-center gap-4"><span className="relative"><img src="logo-v2-192.png" alt="" className="size-14 rounded-2xl" />{left > 0 && <span aria-hidden className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-danger text-xs font-bold text-bg">{left}</span>}</span>
                <p className="text-sm">{left ? `${left} left today` : 'All done today'}</p></div>
            )}
            {on ? <Button block variant="secondary" className="mt-4" onClick={stop}>Switch it off</Button> : <Button block className="mt-4" icon="bell" disabled={busy} onClick={() => void start()}>{busy ? 'One moment' : 'Switch it on'}</Button>}
            <p role="status" className="mt-2 text-sm font-semibold empty:hidden">{msg}</p>
            <p className="mt-2 text-xs text-muted">{kind === 'card' ? 'Swiped it away? It comes back when you log something or open the app.' : 'Your phone asks about notifications, because the number is one of them. It changes when you open the app.'} Made on your phone. Nothing is sent.</p>
          </Card>
        )}

        {android && (
          <Card>
            <h2 className="font-bold">One-tap buttons</h2>
            <Steps>{['Hold the app icon on your home screen.', 'You see Log a meal, My shake and Start workout.', 'Drag one next to the icon. It is now a button of its own.']}</Steps>
            <details className="mt-3 rounded-2xl bg-surface2 px-4 py-1">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold">You only see Site settings?<Icon name="down" size={16} /></summary>
              <p className="text-sm">Then your phone still has the app from when you installed it. Android gets the new one by itself while the app is closed and your phone is charging on Wi-Fi, about once a day. To have it now:</p>
              <Steps>{['Save a backup first, to be safe.', 'Hold the app icon and tap Uninstall. If it offers to clear your data, say no.', 'Open this site in Chrome, tap the three dots, then Install.']}</Steps>
              <LinkButton to="/more?part=data" size="sm" className="my-3">Save a backup</LinkButton>
            </details>
          </Card>
        )}

        <Card>
          <h2 className="flex items-center gap-2 font-bold"><Icon name="calendar" size={18} className="text-accent" />The Muscle calendar in a widget</h2>
          <p className="mt-1 text-sm text-muted">Your calendar app has a widget. With your Muscle calendar in it, the widget shows your workouts, food plan and shopping trips next to everything you already had.</p>
          <WeekFile p={p} days={days} />
          {p.calendar === 'google' && <p className="mt-3 text-sm">In Google Calendar, open the menu and check that <b>Muscle App</b> is ticked. The widget shows every ticked calendar.</p>}
          <LinkButton to="/calendar" size="sm" className="mt-3">Open my calendar</LinkButton>
          <Steps>{ios ? ['Hold an empty place on your home screen.', 'Tap Edit, then Add Widget.', 'Search for your calendar, pick a size and tap Add Widget.'] : ['Hold an empty place on your home screen.', 'Tap Widgets and find your calendar.', 'Hold the widget and drag it where you want it.']}</Steps>
        </Card>

        <Card>
          <h2 className="font-bold">Reminders for meals and your shake</h2>
          <p className="mt-1 text-sm text-muted">We ask about breakfast, lunch, dinner and your shake, and skip what you already logged. While the app is closed, they come through your calendar for now.</p>
          <LinkButton to="/more?part=reminders" size="sm" icon="bell" className="mt-3">Set up my reminders</LinkButton>
        </Card>

        <SectionTitle>Why no widget of our own?</SectionTitle>
        <p className="text-sm text-muted">iPhone and Android only let apps from the App Store or Google Play make one, and this app comes from the web. These are the closest things your phone allows.</p>
      </div>
    </Screen>
  )
}
