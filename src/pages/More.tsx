import { createContext, useContext, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Fold, Tiles } from '../components/Simple'
import { searchHelp } from '../data/help'
import { hasBack, MORE_PARTS, STEP, findParts, partIn, whereIs } from '../lib/simple'
import { isComplete, useStore } from '../store'
import { Button, btn, Card, Chip, LinkButton, Row, Screen, SectionTitle, Segmented, inputCls } from '../components/ui'
import { fmtHeight, fmtWeight } from '../lib/units'
import { buildIcs, downloadIcs, testEvent } from '../lib/ics'
import { isOk } from '../lib/connect'
import { cleanName, greet } from '../lib/name'
import { LEVEL_INFO } from '../lib/plan'
import { openGoals } from '../lib/goals'
import { GOAL_LABEL } from '../lib/nutrition'
import { steps } from '../data/quiz'
import { SETTINGS, type SettingId } from '../data/tabs'
import { describe } from '../lib/answers'
import { isMinor } from '../lib/shakes'
import type { Level, Profile } from '../lib/types'
import { loadChoice, saveChoice, type ThemeChoice } from '../lib/theme'
import ReminderSettings from '../components/ReminderSettings'
import TimeSettings from '../components/TimeSettings'
import { testWeekOn } from '../lib/strength'
import { erasePhotos } from '../lib/photos'
import { LockSetting } from '../components/LockAsk'
import { stopGlance } from '../lib/glance'
import { disablePush } from '../lib/pushsync'
import { ymd } from '../lib/week'
import UpdateCard from '../components/UpdateApp'
import { sportText } from '../lib/sportplan'
import { PowderSetting } from '../components/TeenPowder'
import Testing from '../components/Testing'
import DataCard from '../components/DataCard'
import AutoCalendar, { CalendarSetting, GoogleConnect } from '../components/AutoCalendar'

const LEVELS: Level[] = ['new', 'beginner', 'intermediate', 'advanced']

/** Every part of this page goes through here, so a test can check that each one is explained in Help. */
function Section({ id, children }: { id: SettingId; children: ReactNode }) {
  return <div data-help={`set-${id}`}>{useContext(Folded) ? <Fold title={SETTINGS[id]} keep={`set-${id}`}>{children}</Fold> : <><SectionTitle>{SETTINGS[id]}</SectionTitle>{children}</>}</div>
}
/** The simple layout shows the first part of a page, and the others as lines that open. */
const Folded = createContext(false)

export default function More() {
  const nav = useNavigate()
  const { profile: p, units, unitsSet, setUnits, reset, connections, setAnswer, prefs, setPrefs, customPlan, strength, setStrength, vest, fullPlan } = useStore()
  const testing = testWeekOn({ strength, date: ymd(new Date()) })
  const equipStep = steps.find((x) => x.id === 'equipment')!
  const [confirm, setConfirm] = useState<0 | 1 | 2>(0)
  const [params, setParams] = useSearchParams(), part = STEP.tabs ? partIn(MORE_PARTS, params.get('part')) : undefined, now = MORE_PARTS.find((x) => x.id === part), home = STEP.tabs && !now
  const [q, setQ] = useState(''), found = q.trim() ? searchHelp(q, (p.age ?? 18) >= 18).slice(0, 8) : []
  const open = (id: string) => { setParams({ part: id }); window.scrollTo(0, 0) }
  const [theme, setTheme] = useState<ThemeChoice>(loadChoice)

  const CAL: Record<string, string> = { google: 'Google Calendar', apple: 'Apple Calendar', outlook: 'Outlook Calendar', none: 'None', other: 'Other calendar' }
  const named = (v: string | undefined, other?: string) => (v === 'other' ? other || 'Other' : v ? v[0].toUpperCase() + v.slice(1) : 'Not set')
  const calName = p.calendar === 'other' ? p.calendarOther || 'Other calendar' : p.calendar ? CAL[p.calendar] : 'Not set'
  const rows = [
    { id: 'phone', title: 'Phone', value: named(p.phone, p.phoneOther), result: p.phone === 'other' ? connections.phone : undefined },
    { id: 'calendar', title: 'Calendar', value: calName, result: p.calendar === 'other' ? connections.calendar : undefined },
  ]
  const summary = p.weightKg
    ? `${p.sex}, ${p.age}, ${p.heightCm ? fmtHeight(p.heightCm, units) : ''}, ${fmtWeight(p.weightKg, units)} · ${(p.goal ? GOAL_LABEL[p.goal] : '')} · ${p.daysPerWeek} days`
    : 'Quiz not finished yet.'

  const parts: Record<SettingId, ReactNode> = {
    plan: (
      <Section id="plan">
        <Card><Row title="Make me a plan, build my own, or import one" value={customPlan ? 'Using your own plan' : 'Using the plan we make'} onClick={() => nav('/mine')} />
          <Row title="My workouts" value="The ones you made and saved" onClick={() => nav('/workouts')} />
          <Row title={fullPlan ? 'My full plan' : 'Make my full plan'} value="The months ahead: workouts, running and food" onClick={() => nav('/full-plan')} />
          <Row title="All plans" value="See them next to each other" onClick={() => nav('/plans')} />
          <Row title="On your home screen" value="Streak and today's list outside the app" onClick={() => nav('/home-screen')} />
          <Row title="Holidays" value="Off days and holiday looks" onClick={() => nav('/holidays')} />
          <Row title="Your sport" value={sportText(p.sport) ?? 'Pick your sport and position'} onClick={() => nav('/sport')} /></Card>
      </Section>
    ),
    times: (
      <Section id="times">
        <TimeSettings />
      </Section>
    ),
    gym: (
      <Section id="gym">
        <Card>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Voice says what is next</span>
            <input type="checkbox" className="size-6 accent-[var(--color-accent)]" checked={prefs.voice} onChange={(e) => setPrefs({ voice: e.target.checked })} /></label>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Beeps for the last 3 seconds and the end</span>
            <input type="checkbox" className="size-6 accent-[var(--color-accent)]" checked={prefs.beep} onChange={(e) => setPrefs({ beep: e.target.checked })} /></label>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Hands-free: the timer runs the workout and logs each set</span>
            <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={prefs.handsFree !== false} onChange={(e) => setPrefs({ handsFree: e.target.checked })} /></label>
          <LockSetting />
          <p className="mt-1 text-xs text-muted">Sounds play only while the app is open. We cannot promise alerts while your phone is locked.</p>
        </Card>
      </Section>
    ),
    checks: (
      <Section id="checks">
        <Card>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Ask how I slept and how sore I am</span>
            <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={prefs.dayCheck !== false} onChange={(e) => setPrefs({ dayCheck: e.target.checked })} /></label>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Show my badges and celebrate new ones</span>
            <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={prefs.streaks !== false} onChange={(e) => setPrefs({ streaks: e.target.checked })} /></label>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Show my streak</span>
            <input type="checkbox" className="size-6 shrink-0 accent-[var(--color-accent)]" checked={prefs.streak !== false} onChange={(e) => setPrefs({ streak: e.target.checked })} /></label>
        </Card>
      </Section>
    ),
    data: (
      <Section id="data">
        <DataCard />
      </Section>
    ),
    updates: (
      <Section id="updates">
        <UpdateCard />
      </Section>
    ),
    training: (<>
      <Section id="training">
        <Card>
          <p className="text-sm text-muted">{summary}</p>
          <p className="mb-2 mt-4 text-sm font-semibold">Goal</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Goal">
            {openGoals(p).map((g) => <Chip key={g} on={p.goal === g} onClick={() => setAnswer('goal', g)}>{GOAL_LABEL[g]}</Chip>)}
          </div>
          <p className="mt-2 text-xs text-muted">Changing your goal updates your food and your weekly plan right away.</p>
          <LinkButton to="/plans" size="sm" className="mt-2">See all plans</LinkButton>
          <p className="mb-2 mt-4 text-sm font-semibold">Training level</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Training level">
            {LEVELS.map((l) => <Chip key={l} on={p.level === l} onClick={() => setAnswer('level', l)}>{LEVEL_INFO[l].label}</Chip>)}
          </div>
          {p.level && <p className="mt-2 text-xs text-muted">{LEVEL_INFO[p.level].note}</p>}
          <div className="mt-3 border-t border-line"><Row title="Equipment you have access to" value={describe(equipStep, p, units, unitsSet)} onClick={() => nav('/quiz?edit=equipment')} /><Row title="What to buy for home" value="What helps you most" onClick={() => nav('/buy')} />{(p.age ?? 0) >= 18 && <Row title="Running with a vest" value={vest ? 'On' : 'Off'} onClick={() => nav('/vest')} />}</div>
          <p className="mb-1 text-xs text-muted">Bodyweight moves are always in your plan. Pick none to build everything from bodyweight.</p>
          {!customPlan && p.weightKg && (
            <div className="mt-3 border-t border-line pt-3">
              <p className="text-sm font-semibold">Find your max week</p>
              <p className="mt-1 text-xs text-muted">Find the most you can lift once on your main lifts, so your weights fit you. {testing ? 'It is on this week.' : 'Good after a long break too.'}</p>
              <Button size="sm" variant="secondary" className="mt-2" onClick={() => setStrength(testing ? {} : { since: ymd(new Date()) })}>{testing ? 'Turn it off' : 'Run it this week'}</Button>
            </div>
          )}
          <LinkButton to="/answers" variant="secondary" block icon="edit" className="mt-4">{p.weightKg ? 'Edit all my answers' : 'Open answers'}</LinkButton>
          {!p.weightKg && <LinkButton to="/quiz" block className="mt-2">Start quiz</LinkButton>}
        </Card>
      </Section>
      {isMinor(p) && <PowderSetting p={p as Profile} />}
    </>),
    look: (
      <Section id="look">
        <Card>
          <Segmented label="Appearance" value={theme} onChange={(v) => { setTheme(v); saveChoice(v) }} options={[{ v: 'auto', label: 'Auto' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }]} />
          <p className="mt-2 text-xs text-muted">Auto follows your phone's light or dark setting.</p>
          <LinkButton to="/look" size="sm" block icon="edit" className="mt-3">Make it yours: colors, letters, size, order</LinkButton>
        </Card>
      </Section>
    ),
    units: (
      <Section id="units">
        <Card>
          <Segmented label="Units" value={units} onChange={setUnits} options={[{ v: 'imperial', label: 'US (lb, ft, in)' }, { v: 'metric', label: 'Metric (kg, cm)' }]} />
        </Card>
      </Section>
    ),
    phone: (
      <Section id="phone">
        <Card className="divide-y divide-line py-1!">
          {rows.map((r) => (
            <div key={r.id}>
              <Row title={r.title} value={r.value} onClick={() => nav(`/quiz?edit=${r.id}`)} />
              {r.result && (
                <p className={`-mt-1 pb-3 text-sm ${isOk(r.result) ? 'text-accent' : 'text-danger'}`}>
                  {r.result.status === 'failed' ? 'Failed' : r.result.status === 'skipped' ? 'Skipped' : 'Success'}: {r.result.message}
                </p>
              )}
            </div>
          ))}
        </Card>
        {isComplete(p) ? <div className="mt-2"><GoogleConnect p={p} /></div> : <p className="mt-2 text-sm text-muted">You can connect Google Calendar here once your plan is ready. Finish your questions first.</p>}
        <div className="mt-2">{isComplete(p) ? <CalendarSetting p={p} /> : <AutoCalendar p={p} />}</div>
        {Object.values(connections).some((c) => c && c.method === 'ics-file') && (
          <Button variant="secondary" block icon="download" className="mt-2" onClick={() => downloadIcs('muscle-app-test.ics', buildIcs([testEvent()]))}>Download a test calendar file</Button>
        )}
      </Section>
    ),
    reminders: (
      <Section id="reminders">
        <ReminderSettings />
      </Section>
    ),
    erase: (
      <Section id="erase">
        <Card>
          <h2 className="font-bold">Erase all my data</h2>
          <p className="mt-1 text-sm text-muted">Deletes your plan, workouts, weights, photos, reminders and settings from this phone. Only want the newest version? Use "Update app" above, it keeps everything.</p>
          {confirm === 0 ? (
            <Button variant="danger" block className="mt-3" onClick={() => setConfirm(1)}>Erase all my data</Button>
          ) : (
            <div role="alertdialog" aria-label="Erase all my data" className="mt-3 rounded-2xl border border-danger/40 p-3">
              <p className="font-semibold">{confirm === 1 ? 'Are you sure? Export a backup first if you may want it back.' : 'Last check: this cannot be undone. Everything on this phone will be gone.'}</p>
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setConfirm(0)}>Cancel</Button>
                {confirm === 1
                  ? <Button key="1" variant="danger" className="flex-1" onClick={() => setConfirm(2)}>Yes, go on</Button>
                  : <Button key="2" variant="danger" className="flex-1" onClick={() => { reset(); void erasePhotos(); void disablePush(); void stopGlance(); nav('/') }}>Erase it all</Button>}
              </div>
            </div>
          )}
        </Card>
      </Section>
    ),
  }

  return (
    <Screen title={now?.label ?? 'Settings'} kicker={STEP.tabs ? greet(p.name) : 'More'} action={home ? <Button size="sm" variant="secondary" icon="back" onClick={() => (hasBack() ? nav(-1) : nav('/plan'))}>Back</Button> : now && <Button size="sm" variant="secondary" icon="back" onClick={() => (hasBack() ? nav(-1) : setParams({}, { replace: true }))}>Settings</Button>}>
      {home && <>
        <input type="search" aria-label="Search everything in the app" placeholder="Search, for example units or backup" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        {q.trim() ? <>
          <Tiles parts={findParts(q)} onPick={open} />
          {(found.length > 0 || !findParts(q).length) && <Card className="py-2!"><ul aria-label="Found" className="divide-y divide-line">{found.map((t) => <li key={t.id}><button type="button" className="block min-h-14 w-full py-2 text-left" onClick={() => nav(whereIs(t.path, t.target))}><span className="block font-semibold">{t.title}</span><span className="block text-sm text-muted">{t.text}</span></button></li>)}</ul>{!found.length && <p className="py-2 text-sm">Nothing found. Try another word.</p>}</Card>}
        </> : <Tiles parts={MORE_PARTS} onPick={open} />}
      </>}
      {(!STEP.tabs || part === 'plan') && <Card tone="hero">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-lg font-extrabold text-accent-ink" aria-hidden>{(cleanName(p.name) || '?')[0].toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <label htmlFor="name" className="text-xs font-semibold uppercase tracking-widest text-muted">Your name</label>
            <input id="name" value={p.name ?? ''} maxLength={30} autoComplete="given-name" placeholder="First name"
              onChange={(e) => setAnswer('name', e.target.value)} onBlur={(e) => setAnswer('name', cleanName(e.target.value))}
              className="block min-h-11 w-full bg-transparent text-xl font-bold outline-none placeholder:text-muted" />
          </div>
        </div>
        <p className="mt-1 text-xs text-muted">Used for greetings and reminders. Stored only on this phone.</p>
      </Card>}

      {!STEP.tabs && <LinkButton to="/help" block icon="info">Help and walkthrough</LinkButton>}
      {!STEP.tabs && <LinkButton to="/look" block icon="edit">Change the colors of the app</LinkButton>}

      {now?.sections.map((id, i) => <Folded.Provider key={id} value={i > 0}>{parts[id]}</Folded.Provider>)}
      {!STEP.tabs && parts.plan}

      {!STEP.tabs && parts.times}

      {!STEP.tabs && parts.gym}

      {!STEP.tabs && parts.checks}

      {!STEP.tabs && parts.data}

      {!STEP.tabs && parts.updates}

      {!STEP.tabs && parts.training}

      {!STEP.tabs && parts.look}

      {!STEP.tabs && parts.units}

      {!STEP.tabs && parts.phone}

      {!STEP.tabs && parts.reminders}

      {(!STEP.tabs || part === 'help') && <>
      {STEP.tabs && <LinkButton to="/help" variant="primary" size="lg" block icon="info">Help and walkthrough</LinkButton>}
      <Testing />

      <LinkButton to="/code" block>Enter a coupon code</LinkButton>
      <LinkButton to="/safety" block>Health, safety and terms</LinkButton>
      <LinkButton to="/credits" block>Sources and credits</LinkButton>
      <a className={btn('secondary', 'md', true)} href="privacy.html">Privacy policy</a>
      </>}

      {!STEP.tabs && parts.erase}
    </Screen>
  )
}
