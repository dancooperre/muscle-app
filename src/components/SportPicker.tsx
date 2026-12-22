import { useState } from 'react'
import { SPORTS } from '../data/sports'
import { positionOf, sportOf, type SportPick } from '../lib/sportplan'
import { useStore } from '../store'
import { BottomBar, Button, Chip, cx, inputCls } from './ui'

interface Draft { id?: string; pos?: string; name?: string }
export const pickOf = (d: Draft, on: boolean): SportPick | undefined => {
  if (!d.id || !d.pos || !positionOf({ id: d.id, pos: d.pos })) return undefined
  const name = d.id === 'other' ? d.name?.trim() : undefined
  return { id: d.id, pos: d.pos, ...(name ? { name } : {}), on }
}

/** The sport first, then the position with what it does. */
export function SportFields({ value, onChange }: { value: Draft; onChange: (d: Draft) => void }) {
  const sport = sportOf(value.id)
  return (
    <div className="space-y-5">
      <div role="group" aria-label="Sport" className="flex flex-wrap gap-2">
        {SPORTS.map((s) => <Chip key={s.id} on={value.id === s.id} onClick={() => onChange({ ...value, id: s.id, pos: value.id === s.id ? value.pos : s.positions.length === 1 ? s.positions[0].id : undefined })}>{s.label}</Chip>)}
      </div>
      {sport?.id === 'other' && <input className={inputCls} aria-label="Name of your sport" placeholder="Name of your sport" maxLength={40} value={value.name ?? ''} onChange={(e) => onChange({ ...value, name: e.target.value })} />}
      {sport && sport.positions.length > 1 && (
        <div role="group" aria-label={sport.id === 'other' ? 'What matters most in it' : 'Position'} className="rise space-y-2">
          <p className="font-semibold">{sport.id === 'other' ? 'What matters most in it?' : ['track', 'swimming', 'combat'].includes(sport.id) ? 'Which one do you do?' : 'What position do you play?'}</p>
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
      <BottomBar><Button size="lg" block onClick={() => { setAnswer('sport', pick ?? null); onDone() }}>{pick ? label : 'Skip'}</Button></BottomBar>
    </div>
  )
}
