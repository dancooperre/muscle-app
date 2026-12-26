import { useState, type ReactNode } from 'react'
import type { FileEvent } from '../lib/mycal'
import { Button } from './ui'

/** What leaves, in plain words, with two titles so they know which calendar it is. */
function leaves(events: FileEvent[]): string {
  const now = Date.now(), next = events.filter((e) => e.e > now).sort((a, b) => a.s - b.s), names = [...new Set(next.map((e) => e.t))].slice(0, 2)
  if (!next.length) return 'It has no coming events here.'
  return `${next.length === 1 ? 'Its event leaves' : `Its ${next.length} coming events leave`} the app, with their reminders: ${names.map((n) => `“${n}”`).join(', ')}${next.length > names.length ? ' and more' : ''}.`
}
/** A calendar they added, with a Remove button that asks first (Dan, December 26, 2026). For every age, and only in this app. */
export default function RemoveCalendar({ name, events, note, onRemove, children }: { name: string; events: FileEvent[]; /** something else they should know first */ note?: string; onRemove: () => void; children?: ReactNode }) {
  const [ask, setAsk] = useState(false)
  if (!ask) return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">{children}
      <Button size="sm" variant="secondary" className="ml-auto" aria-label={`Remove ${name}`} onClick={() => setAsk(true)}>Remove</Button></div>
  )
  return (
    <div role="group" aria-label={`Remove ${name}?`}>
      <p className="break-words font-bold">Remove “{name}”?</p>
      <p className="mt-1 break-words text-sm text-muted">{leaves(events)} Nothing changes in the calendar itself, and you can add it again any time.{note ? ` ${note}` : ''}</p>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
        <Button autoFocus variant="secondary" onClick={() => setAsk(false)}>Keep it</Button>
        <Button variant="danger" onClick={onRemove}>Yes, remove it</Button>
      </div>
    </div>
  )
}
