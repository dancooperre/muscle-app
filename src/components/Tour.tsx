import { SETTINGS_NAME, whereIs } from '../lib/simple'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { TOUR, WELCOME, type Stop } from '../data/help'
import { isComplete, useStore } from '../store'
import { ymd } from '../lib/week'
import Icon from './Icon'
import { Button, cx } from './ui'

/** The welcome question, the walkthrough and "Show me" from the Help page. They only point at things: nothing is logged, changed or asked for. */
export default function Tour() {
  const { help, setHelp, profile, done, sessions } = useStore()
  const { pathname, search, state, key } = useLocation()
  const nav = useNavigate()
  const show = (state as { show?: Stop } | null)?.show
  const [closed, setClosed] = useState('')
  const ready = done && isComplete(profile)
  // never on top of a running workout, or in the middle of the quiz
  const training = Object.values(sessions).some((x) => x.gymOn && x.date === ymd(new Date())) && pathname === '/workout'
  if (training || pathname === '/quiz' || (pathname === '/goals' && search.includes('first='))) return null // the last step of getting started
  if (show && closed !== key) return <Spot stop={show} onClose={() => setClosed(key)} buttons={<Button size="sm" onClick={() => setClosed(key)}>Got it</Button>} />
  if (!help.asked) return <Welcome onDone={(yes) => { setHelp(yes ? { asked: 'yes', at: 0 } : { asked: 'no' }); if (yes && !ready) nav('/quiz') }} />
  if (help.at === undefined || !ready || pathname === '/') return null
  const at = help.at, last = at === TOUR.length - 1, end = () => { setHelp({ at: undefined }); nav('/plan') }
  return (
    <Spot stop={TOUR[at]} count={`${at + 1} of ${TOUR.length}`} onClose={end} buttons={
      <>
        {!last && <Button size="sm" variant="ghost" onClick={end}>Skip</Button>}
        <span className="flex-1" />
        {at > 0 && <Button size="sm" variant="secondary" onClick={() => setHelp({ at: at - 1 })}>Back</Button>}
        <Button size="sm" onClick={() => (last ? end() : setHelp({ at: at + 1 }))}>{last ? 'Finish' : 'Next'}</Button>
      </>
    } />
  )
}

/** While something is on top, the page behind it can not be tapped or read out. */
function useCover() {
  useLayoutEffect(() => {
    const root = document.getElementById('root')!
    root.inert = true
    return () => { root.inert = false }
  }, [])
}

function Spot({ stop, count, buttons, onClose }: { stop: Stop; count?: string; buttons: React.ReactNode; onClose: () => void }) {
  const nav = useNavigate(), { pathname } = useLocation()
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number }>()
  const title = useRef<HTMLHeadingElement>(null)
  useCover()
  useEffect(() => { const to = whereIs(stop.path, stop.target); if (pathname !== to.split('?')[0]) nav(to, { replace: true }) }, [stop, pathname, nav])
  useEffect(() => { const to = whereIs(stop.path, stop.target); if (to !== stop.path) nav(to, { replace: true }) }, [stop, nav]) // the part of the page it is on
  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [stop])
  useEffect(() => {
    let el: Element | null = null, tries = 0
    setBox(undefined)
    const measure = () => {
      if (!el?.isConnected) return
      const r = el.getBoundingClientRect(), top = Math.max(6, r.top - 6), bottom = Math.min(window.innerHeight - 6, r.bottom + 6)
      setBox((b) => { const n = { top, left: Math.max(4, r.left - 6), width: Math.min(window.innerWidth - 8, r.width + 12), height: Math.max(0, bottom - top) }; return b && Object.keys(n).every((k) => Math.abs(b[k as 'top'] - n[k as 'top']) < 1) ? b : n })
    }
    // pages load when they are opened, and can still grow after that
    const t = setInterval(() => {
      if (!el?.isConnected) {
        el = stop.target ? document.querySelector(`[data-help="${stop.target}"]`) : null
        if (el) { const y = el.getBoundingClientRect().top + window.scrollY; window.scrollTo(0, Math.max(0, y - 16)) } else if (++tries === 1 && !stop.target) window.scrollTo(0, 0)
      }
      measure()
    }, 100)
    return () => clearInterval(t)
  }, [stop])
  // the note goes where the most room is
  const low = !!box && box.top > window.innerHeight - box.top - box.height
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text" onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      {box ? <div aria-hidden className="pointer-events-none absolute rounded-3xl border-2 border-accent" style={{ ...box, boxShadow: '0 0 0 9999px rgb(0 0 0 / .6)' }} /> : <div aria-hidden className="absolute inset-0 bg-black/60" />}
      <div className={cx('absolute inset-x-3 mx-auto max-w-md rounded-3xl border border-line bg-surface p-4 shadow-2xl', low ? 'top-[max(.75rem,env(safe-area-inset-top))]' : 'bottom-[max(.75rem,env(safe-area-inset-bottom))]')}>
        {count && <p className="text-xs font-semibold text-muted">{count}</p>}
        <h2 id="tour-title" ref={title} tabIndex={-1} className="text-lg font-extrabold outline-none">{stop.title}</h2>
        <p id="tour-text" className="mt-1">{stop.text}</p>
        <div className="mt-3 flex items-center gap-2">{buttons}</div>
      </div>
    </div>, document.body)
}

function Welcome({ onDone }: { onDone: (yes: boolean) => void }) {
  const [at, setAt] = useState<'ask' | 'no' | number>('ask')
  const title = useRef<HTMLHeadingElement>(null)
  useCover()
  useEffect(() => { title.current?.focus() }, [at])
  const card = typeof at === 'number' ? WELCOME[at] : undefined
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:items-center" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-3xl border border-line bg-surface p-5 shadow-2xl">
        {card && <p className="text-xs font-semibold text-muted">{(at as number) + 1} of {WELCOME.length}</p>}
        {card && <span className="mt-2 flex size-12 items-center justify-center rounded-2xl bg-accent/15 text-accent"><Icon name={card.icon} size={24} /></span>}
        <h2 id="welcome-title" ref={title} tabIndex={-1} className="mt-2 text-xl font-extrabold outline-none">{card ? card.title : at === 'no' ? 'No problem' : 'Welcome! Would you like a quick walkthrough?'}</h2>
        <p className="mt-2 text-muted">{card ? card.text : at === 'no' ? `You can find this any time under ${SETTINGS_NAME}, then Help.` : 'It shows you what the app can do. You can stop at any moment.'}</p>
        <div className="mt-5 grid gap-2">
          {at === 'ask' ? <><Button block onClick={() => setAt(0)}>Yes, show me</Button><Button block variant="secondary" onClick={() => setAt('no')}>Not now</Button></>
            : at === 'no' ? <Button block onClick={() => onDone(false)}>Okay</Button>
              : <div className="flex gap-2">{(at as number) > 0 && <Button variant="secondary" className="flex-1" onClick={() => setAt((at as number) - 1)}>Back</Button>}<Button className="flex-1" onClick={() => (at === WELCOME.length - 1 ? onDone(true) : setAt((at as number) + 1))}>Next</Button></div>}
        </div>
      </div>
    </div>, document.body)
}
