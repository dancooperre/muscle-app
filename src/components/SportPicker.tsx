import { Fragment, useRef, useState } from 'react'
import { SPORTS, SPORT_GROUPS, type Sport, type SportGroup } from '../data/sports'
import { findSports, knownAs, positionOf, sportOf, type Lead, type SportPick } from '../lib/sportplan'
import { isDay, plusDays, type Season } from '../lib/season'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { BottomBar, Button, Chip, Field, cx, inputCls } from './ui'

const OTHER = SPORTS.find((s) => s.id === 'other')!
export interface Draft { id?: string; pos?: string; name?: string; season?: Season; turn?: string; lead?: Lead }
export const pickOf = (d: Draft, on: boolean): SportPick | undefined => {
  if (!d.id || !d.pos || !positionOf({ id: d.id, pos: d.pos })) return undefined
  const name = d.id === 'other' ? d.name?.trim() : undefined
  return { id: d.id, pos: d.pos, ...(name ? { name } : {}), on, ...(d.season ? { season: d.season, ...(d.turn ? { turn: d.turn } : {}) } : {}), ...(d.lead ? { lead: d.lead } : {}) }
}

const row = (on: boolean) => cx('block min-h-14 w-full rounded-2xl border px-4 py-2 text-left transition active:scale-[.99]', on ? 'border-accent bg-accent/15' : 'border-line bg-surface2')
const eventOf = (id: string | undefined) => sportOf(id)?.event

/** The sport first, by search or by kind, then the position with what it does. */
export function SportFields({ value, onChange }: { value: Draft; onChange: (d: Draft) => void }) {
  const [text, setText] = useState(''), [open, setOpen] = useState<SportGroup>(), [changing, setChanging] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  const sport = sportOf(value.id), other = sport?.id === 'other', known = other ? knownAs(value.name) : undefined, typed = text.trim(), hits = findSports(typed)
  const choose = (s: Sport, pos?: string, name?: string) => {
    const list = s.positions.filter((x) => !x.old), same = value.id === s.id
    onChange({ ...value, ...(same ? {} : { season: undefined, turn: undefined, lead: undefined }), id: s.id, pos: pos ?? (same ? value.pos : list.length === 1 ? list[0].id : undefined), ...(name ? { name } : {}) })
    setChanging(false); setText('')
    requestAnimationFrame(() => { top.current?.focus({ preventScroll: true }); top.current?.scrollIntoView?.({ block: 'nearest' }) })
  }
  if (!sport || changing) return (
    <div ref={top} tabIndex={-1} className="space-y-3 outline-none">
      <Field label="Find your sport or position"><input type="search" className={inputCls} maxLength={40} placeholder="Type a sport" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      {typed ? (
        <div role="group" aria-label="Sports we found" className="rise space-y-2">
          {hits.slice(0, 12).map((h) => (
            <button key={h.sport.id} onClick={() => choose(h.sport, h.pos)} className={row(false)}><span className="block font-semibold">{h.sport.label}</span>{h.by && <span className="block text-sm text-muted">Also: {h.by}</span>}</button>
          ))}
          {!hits.length && <p role="status" className="text-sm text-muted">We do not have that one yet.</p>}
          {hits.length < 4 && <button onClick={() => choose(OTHER, undefined, typed)} className={row(false)}><span className="block font-semibold">Use &ldquo;{typed}&rdquo; as my sport</span><span className="block text-sm text-muted">Then say what matters most in it.</span></button>}
        </div>
      ) : (
        <div role="group" aria-label="Sport" className="space-y-2">
          {(Object.keys(SPORT_GROUPS) as SportGroup[]).map((g) => {
            const list = SPORTS.filter((s) => s.group === g && !s.old && s.id !== 'other'), on = open === g
            return (
              <div key={g}>
                <button aria-expanded={on} onClick={() => setOpen(on ? undefined : g)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-surface2 px-4 py-2 text-left">
                  <span className="min-w-0 flex-1 font-semibold">{SPORT_GROUPS[g]}</span><span className="text-sm text-muted">{list.length}</span><Icon name="chevron" size={18} className={cx('shrink-0 text-muted transition', on ? '-rotate-90' : 'rotate-90')} />
                </button>
                {on && <div className="rise flex flex-wrap gap-2 px-1 py-3">{list.map((s) => <Chip key={s.id} on={value.id === s.id} onClick={() => choose(s)}>{s.label}</Chip>)}</div>}
              </div>
            )
          })}
          <Chip on={value.id === 'other'} onClick={() => choose(OTHER)}>Another sport</Chip>
        </div>
      )}
      {sport && <Button size="sm" variant="ghost" onClick={() => setChanging(false)}>Keep {sport.label}</Button>}
    </div>
  )
  const list = sport.positions.filter((x) => sport.old || !x.old || value.pos === x.id), title = other ? 'What matters most in it?' : sport.kinds ? 'Which one do you do?' : 'What position do you play?'
  return (
    <div ref={top} tabIndex={-1} className="space-y-5 outline-none">
      <div className="flex flex-wrap items-center gap-2"><p className="min-w-0 flex-1 text-lg font-bold">{sport.label}</p><Button size="sm" variant="secondary" onClick={() => setChanging(true)}>Change sport</Button></div>
      {sport.old && <p role="status" className="text-sm text-muted">Each of these is a sport of its own now, with its own positions. Tap Change sport to pick yours.</p>}
      {other && (
        <div>
          <Field label="What other sport do you do?"><input className={inputCls} maxLength={40} value={value.name ?? ''} onChange={(e) => onChange({ ...value, name: e.target.value })} /></Field>
          {known && <div role="status" className="mt-2 flex flex-wrap items-center gap-2"><p className="min-w-0 flex-1 text-sm">We have a plan for that.</p><Button size="sm" onClick={() => choose(known)}>Use {known.label}</Button></div>}
        </div>
      )}
      {list.length > 1 && (
        <div role="group" aria-label={title} className="rise space-y-2">
          <p className="font-semibold">{title}</p>
          {list.map((x, i) => (
            <Fragment key={x.id}>
              {x.group && x.group !== list[i - 1]?.group && <p className="pt-2 text-sm font-semibold text-muted">{x.group}</p>}
              <button aria-pressed={value.pos === x.id} onClick={() => onChange({ ...value, pos: x.id })} className={row(value.pos === x.id)}>
                <span className={cx('block font-semibold', value.pos === x.id && 'text-accent')}>{x.label}</span><span className="block text-sm text-muted">{x.job}</span>
              </button>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  )
}

/** In season or off season, and when that changes. The date can stay empty. */
export function SeasonFields({ value, onChange }: { value: Pick<Draft, 'id' | 'season' | 'turn'>; onChange: (v: Pick<Draft, 'season' | 'turn'>) => void }) {
  const today = ymd(new Date()), event = eventOf(value.id) ?? 'game', [text, setText] = useState(value.turn ?? '')
  const ok = (d: string) => isDay(d) && d > today && d <= plusDays(today, 366)
  const pick = (season: Season) => { if (season === value.season) return; setText(''); onChange({ season, turn: undefined }) }
  return (
    <div role="group" aria-label="Season">
      <p className="font-semibold">Are you in season right now?</p>
      <div className="mt-2 flex flex-wrap gap-2"><Chip on={value.season === 'in'} onClick={() => pick('in')}>In season</Chip><Chip on={value.season === 'off'} onClick={() => pick('off')}>Off season</Chip></div>
      {value.season && (
        <div className="rise mt-3">
          <Field label={value.season === 'off' ? `When is your first ${event}? You can skip this.` : `When is your last ${event}? You can skip this.`} hint="A guess is fine. We ask you before anything switches.">
            <input type="date" className={inputCls} min={plusDays(today, 1)} max={plusDays(today, 366)} value={text} onChange={(e) => { const d = e.target.value; setText(d); onChange({ season: value.season, turn: ok(d) ? d : undefined }) }} />
          </Field>
          {text && !ok(text) && <p role="status" className="mt-1 text-sm text-danger">Pick a day in the next 12 months.</p>}
        </div>
      )}
    </div>
  )
}

/** The question in the quiz. Skipping is fine. */
export function SportStep({ label, onDone }: { label: string; onDone: () => void }) {
  const { profile, setAnswer } = useStore()
  const [d, setD] = useState<Draft>(profile.sport ?? {})
  const [on, setOn] = useState(profile.sport?.on ?? true)
  const pick = pickOf(d, on)
  return (
    <div>
      <SportFields value={d} onChange={setD} />
      {pick && (
        <div role="group" aria-label="Should your workouts fit your sport?" className="rise mt-6">
          <p className="font-semibold">Should your workouts fit your sport?</p>
          <p className="mt-0.5 text-sm text-muted">Same days, same big lifts. The smaller exercises are picked for your position.</p>
          <div className="mt-2.5 flex flex-wrap gap-2"><Chip on={on} onClick={() => setOn(true)}>Yes, build them for it</Chip><Chip on={!on} onClick={() => setOn(false)}>No, only show me tips</Chip></div>
        </div>
      )}
      {pick && <div className="rise mt-6"><SeasonFields key={pick.id} value={d} onChange={(v) => setD({ ...d, ...v })} /></div>}
      <BottomBar><Button size="lg" block onClick={() => { setAnswer('sport', pick ?? null); onDone() }}>{pick ? label : 'Skip'}</Button></BottomBar>
    </div>
  )
}
