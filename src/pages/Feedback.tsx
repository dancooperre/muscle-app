import { useState } from 'react'
import Icon from '../components/Icon'
import { Badge, Button, Card, LinkButton, Screen, SectionTitle, Why, cx, inputCls } from '../components/ui'
import { newId } from '../lib/food'
import { KINDS, MAX_NOTE, shareText, withCodes, type Kind, type Note } from '../lib/feedback'
import { openNotes } from '../lib/fixed'
import { toast } from '../lib/toast'
import { shortDate } from '../lib/timeset'
import { VERSION, versionText } from '../lib/update'
import { ymd } from '../lib/week'
import { useStore } from '../store'

/** Problems, ideas, exercises and recipes. Saved on the phone, and shared only by the person. */
export default function Feedback() {
  const { notes: all, setNotes } = useStore(), notes = openNotes(all)
  const [kind, setKind] = useState<Kind>('problem')
  const [text, setText] = useState('')
  const [msg, setMsg] = useState<string>()
  const add = () => {
    setNotes((l) => [{ id: newId(), kind, text: text.trim().slice(0, MAX_NOTE), date: ymd(new Date()) }, ...l])
    setText(''); setMsg(undefined); toast('Saved. Now share it with one tap.')
    window.setTimeout(() => document.getElementById('my-notes')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50)
  }
  const share = async (picked: Note[]) => {
    const list = withCodes(picked), codes = new Map(list.map((n) => [n.id, n.code]))
    const body = shareText(list, versionText(VERSION)), ids = new Set(list.map((n) => n.id))
    try {
      if (navigator.share) { await navigator.share({ text: body }); setMsg('Thank you! When it is done, the app tells you.') }
      else { await navigator.clipboard.writeText(body); setMsg('Copied. Paste it into a message.') }
      setNotes((l) => l.map((n) => (ids.has(n.id) ? { ...n, sent: true, code: codes.get(n.id) } : n)))
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setMsg('That did not work. Hold your finger on the note to copy it.') }
  }
  const open = notes.filter((n) => !n.sent)
  return (
    <Screen kicker="Still in testing" title="Help make it better" subtitle="This app changes over time, and your notes decide what comes next." action={<LinkButton to="/more?part=help" size="sm" icon="back">Settings</LinkButton>}>
      <Card help="feedback">
        <div role="group" aria-label="What is it about?" className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-2">
          {(Object.keys(KINDS) as Kind[]).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={cx('flex min-h-14 items-center gap-2 rounded-2xl border px-3 py-2 text-left text-sm font-semibold transition active:scale-[.98]', kind === k ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface2')}>
              <Icon name={KINDS[k].icon} size={18} className="shrink-0" />{KINDS[k].label}
            </button>
          ))}
        </div>
        <label htmlFor="note" className="mt-4 block font-semibold">{KINDS[kind].ask}</label>
        <textarea id="note" rows={5} maxLength={MAX_NOTE} value={text} onChange={(e) => { setText(e.target.value); setMsg(undefined) }} className={cx(inputCls, 'mt-2 py-3')} />
        <Button block className="mt-3" disabled={!text.trim()} onClick={add}>Save my note</Button>
        <p role="status" className="mt-2 text-sm font-semibold text-accent empty:hidden">{msg}</p>
      </Card>
      {notes.length > 0 && (
        <div id="my-notes" className="scroll-mt-6">
          <SectionTitle>Your notes</SectionTitle>
          {open.length > 0 && <Button block className="mb-3" onClick={() => void share(open)}>{open.length === 1 ? 'Share my note' : `Share my ${open.length} new notes`}</Button>}
          <Card className="divide-y divide-line py-1!">
            {notes.map((n) => (
              <div key={n.id} className="py-3">
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted"><Badge tone="accent">{KINDS[n.kind].short}</Badge>{shortDate(n.date)}{n.sent && <span>· shared{n.code ? `, code ${n.code}` : ''}</span>}</p>
                <p className="mt-1 whitespace-pre-wrap break-words select-text">{n.text}</p>
                <div className="mt-1 flex flex-wrap gap-2">{n.sent && <Button size="sm" variant="ghost" onClick={() => void share([n])}>Share again</Button>}<Button size="sm" variant="ghost" aria-label={`Delete the note from ${shortDate(n.date)}`} onClick={() => setNotes((l) => l.filter((x) => x.id !== n.id))}>Delete</Button></div>
              </div>
            ))}
          </Card>
        </div>
      )}
      <Why label="Where do my notes go?">They stay on this phone until you tap Share. Then your phone asks who gets them: pick the person who showed you this app. Only your notes, a random code for each and the version of the app are in it, never your name, weight or workouts. When we fix it, the code comes back with an update. Then the app tells you, and the note leaves your list.</Why>
    </Screen>
  )
}
