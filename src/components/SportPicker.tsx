import { useState } from 'react'
import { SPORTS, type Sport } from '../data/sports'
import { knownAs, positionOf, sportOf, type Lead, type SportPick } from '../lib/sportplan'
import { isDay, plusDays, type Season } from '../lib/season'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import { BottomBar, Button, Chip, Field, cx, inputCls } from './ui'

export interface Draft { id?: string; pos?: string; name?: string; season?: Season; turn?: string; lead?: Lead }
export const pickOf = (d: Draft, on: boolean): SportPick | undefined => {
  if (!d.id || !d.pos || !positionOf({ id: d.id, pos: d.pos })) return undefined
  const name = d.id === 'other' ? d.name?.trim() : undefined
  return { id: d.id, pos: d.pos, ...(name ? { name } : {}), on, ...(d.season ? { season: d.season, ...(d.turn ? { turn: d.turn } : {}) } : {}), ...(d.lead ? { lead: d.lead } : {}) }
}

/** The sport first, then the position with what it does. */
export function SportFields({ value, onChange }: { value: Draft; onChange: (d: Draft) => void }) {
  const sport = sportOf(value.id), known = sport?.id === 'other' ? knownAs(value.name) : undefined
  const choose = (s: Sport) => onChange({ ...value, ...(value.id === s.id ? {} : { season: undefined, turn: undefined, lead: undefined }), id: s.id, pos: value.id === s.id ? value.pos : s.positions.length === 1 ? s.positions[0].id : undefined })
  return (
    <div className="space-y-5">
      <div role="group" aria-label="Sport" className="flex flex-wrap gap-2">
        {SPORTS.map((s) => <Chip key={s.id} on={value.id === s.id} onClick={() => choose(s)}>{s.label}</Chip>)}
      </div>
      {sport?.id === 'other' && (
        <div className="rise">
          <Field label="What other sport do you do?"><input className={inputCls} maxLength={40} value={value.name ?? ''} onChange={(e) => onChange({ ...value, name: e.target.value })} /></Field>
          {known && <div role="status" className="mt-2 flex flex-wrap items-center gap-2"><p className="min-w-0 flex-1 text-sm">We have a plan for that.</p><Button size="sm" onClick={() => choose(known)}>Use {known.label}</Button></div>}
        </div>
      )}
      {sport && sport.positions.length > 1 && (
        <div role="group" aria-label={sport.id === 'other' ? 'What matters most in it' : 'Position'} className="rise space-y-2">
          <p className="font-semibold">{sport.id === 'other' ? 'What matters most in it?' : ['track', 'swimming', 'combat', 'cheer', 'cycling'].includes(sport.id) ? 'Which one do you do?' : 'What position do you play?'}</p>
          {sport.positions.map((x) => (
            <button key={x.id} aria-pressed={value.pos === x.id} onClick={() => onChange({ ...value, pos: x.id })} className={cx('block min-h-14 w-full rounded-2xl border px-4 py-2 text-left transition active:scale-[.99]', value.pos === x.id ? 'border-accent bg-accent/15' : 'border-line bg-surface2')}>
              <span className={cx('block font-semibold', value.pos === x.id && 'text-accent')}>{x.label}</span><span className="block text-sm text-muted">{x.job}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** In season or off season, and when that changes. The date can stay empty. */
export function SeasonFields({ value, onChange }: { value: Pick<Draft, 'season' | 'turn'>; onChange: (v: Pick<Draft, 'season' | 'turn'>) => void }) {
  const today = ymd(new Date()), [text, setText] = useState(value.turn ?? '')
  const ok = (d: string) => isDay(d) && d > today && d <= plusDays(today, 366)
  const pick = (season: Season) => { if (season === value.season) return; setText(''); onChange({ season, turn: undefined }) }
  return (
    <div role="group" aria-label="Season">
      <p className="font-semibold">Are you in season right now?</p>
      <div className="mt-2 flex flex-wrap gap-2"><Chip on={value.season === 'in'} onClick={() => pick('in')}>In season</Chip><Chip on={value.season === 'off'} onClick={() => pick('off')}>Off season</Chip></div>
      {value.season && (
        <div className="rise mt-3">
          <Field label={value.season === 'off' ? 'When is your first game or race? You can skip this.' : 'When is your last game or race? You can skip this.'} hint="A guess is fine. We ask you before anything switches.">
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
