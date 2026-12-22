import { useState } from 'react'
import { MEASURE, type Spot } from '../data/measure'
import Icon from './Icon'

/** How to put the tape: a small figure with the tape on it, and the steps. */
export default function MeasureHow({ spot }: { spot: Spot }) {
  const [open, setOpen] = useState(false), m = MEASURE[spot]
  return (
    <div className="mb-3">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-medium text-accent"><Icon name="info" size={16} />How to measure<Icon name={open ? 'up' : 'down'} size={14} /></button>
      {open && (
        <div className="rise flex flex-wrap items-center gap-4 rounded-2xl bg-surface2 p-3">
          <svg viewBox="0 0 100 200" className="h-44 w-auto shrink-0" role="img" aria-label={`The tape goes ${m.where}`}>
            <g className="fill-line">
              <circle cx="50" cy="17" r="12" /><rect x="45" y="27" width="10" height="9" />
              <path d="M31 36h38q6 0 7 7l-4 26-5 21q-1 8 2 17H31q3-9 2-17l-5-21-4-26q1-7 7-7z" />
              <path d="M24 38q-8 2-9 14l-3 28-2 27q0 5 4 5t5-5l4-26 6-26z" /><path d="M76 38q8 2 9 14l3 28 2 27q0 5-4 5t-5-5l-4-26-6-26z" />
              <path d="M31 106h18l-1 40-3 45q0 4-5 4t-5-4l-1-43q-5-20-3-42z" /><path d="M69 106H51l1 40 3 45q0 4 5 4t5-4l1-43q5-20 3-42z" />
            </g>
            <ellipse cx={m.tape[0]} cy={m.tape[1]} rx={m.tape[2]} ry="4" className="fill-none stroke-accent" strokeWidth="3.5" />
          </svg>
          <ol className="min-w-[10rem] flex-1 list-decimal space-y-1.5 pl-5 text-sm">{m.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        </div>
      )}
    </div>
  )
}
