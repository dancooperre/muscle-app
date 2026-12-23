import { useNavigate } from 'react-router-dom'
import { KINDS } from '../lib/feedback'
import { doneNotes, stillThere } from '../lib/fixed'
import { toast } from '../lib/toast'
import { ymd } from '../lib/week'
import { useStore } from '../store'
import Icon from './Icon'
import { Button } from './ui'

/** Tells people that a problem they shared is fixed. After "Great" it is gone from their phone. */
export default function FixedCard() {
  const { notes, setNotes } = useStore(), go = useNavigate(), done = doneNotes(notes)
  if (!done.length) return null
  const ids = new Set(done.map((d) => d.note.id))
  const again = (id: string) => { setNotes((l) => stillThere(l, id, ymd(new Date()))); toast('Sorry! It is back on your list. Please share it again.'); void go('/feedback') }
  return (
    <div className="mx-auto w-full max-w-md px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:max-w-3xl md:px-6">
      <section aria-label="Your notes, fixed" className="rounded-3xl border border-accent/40 bg-accent/10 p-4">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Icon name="check" size={22} className="text-accent" />{done.every((d) => d.note.kind === 'problem') ? (done.length === 1 ? 'We fixed your problem' : `We fixed ${done.length} of your problems`) : 'You asked, we did it'}</h2>
        <ul className="mt-2 divide-y divide-line">
          {done.map(({ note, say }) => (
            <li key={note.id} className="py-2">
              <p className="font-semibold">{say}</p>
              <p className="mt-1 line-clamp-2 break-words text-sm text-muted">Your {KINDS[note.kind].short.toLowerCase()}: {note.text}</p>
              <Button size="sm" variant="ghost" aria-label={`Not right yet: ${say}`} onClick={() => again(note.id)}>Not right yet</Button>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">Thank you for telling us. {done.length === 1 ? 'It is' : 'They are'} off your list.</p>
        <Button block className="mt-3" onClick={() => setNotes((l) => l.filter((n) => !ids.has(n.id)))}>Great</Button>
      </section>
    </div>
  )
}
