import { useState } from 'react'
import { Button, Card, Field, Screen, inputCls } from '../components/ui'
import { embedUrl, videoFor, watchUrl } from '../data/demos'
import { EXERCISES } from '../data/exercises'

const LIST = EXERCISES.flatMap((e) => { const video = videoFor(e.id); return video ? [{ e, video }] : [] })
/** "1:05" or "65" to seconds */
const secs = (t: string): number | undefined => { const m = /^\s*(?:(\d{1,3}):)?(\d{1,4})\s*$/.exec(t); return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : undefined }

/**
 * For the maker of the app, not linked anywhere: watch a how-to video, note where the exercise starts and ends, try it,
 * and copy the times. They go into VIDEOS in src/data/demos.ts. Nothing here is saved or sent.
 */
export default function Trim() {
  const [id, setId] = useState(LIST[0].e.id)
  const [from, setFrom] = useState(''), [to, setTo] = useState('')
  const [play, setPlay] = useState<{ n: number; start: number; end?: number }>({ n: 0, start: 0 })
  const [done, setDone] = useState<Record<string, string>>({})
  const [copied, setCopied] = useState(false)
  const { e, video } = LIST.find((x) => x.e.id === id)!
  const start = secs(from), end = secs(to), ok = start !== undefined && end !== undefined && end > start
  const lines = Object.values(done).join('\n')
  const show = (next: string) => { setId(next); setFrom(''); setTo(''); setPlay({ n: 0, start: 0 }) }
  return (
    <Screen title="Shorten the videos" subtitle="Find where the exercise starts and ends">
      <Card>
        <Field label="Exercise"><select className={inputCls} value={id} onChange={(x) => show(x.target.value)}>{LIST.map((x) => <option key={x.e.id} value={x.e.id}>{done[x.e.id] || x.video.endSeconds ? '✓ ' : ''}{x.e.name}</option>)}</select></Field>
        <iframe key={`${id}${play.n}`} title={`Video: ${e.name}`} className="mt-3 aspect-video w-full rounded-2xl border-0 bg-surface2" allow="autoplay; encrypted-media; fullscreen" referrerPolicy="strict-origin-when-cross-origin" src={embedUrl({ videoId: video.videoId, startSeconds: play.start, endSeconds: play.end })} />
        <p className="mt-1 text-xs text-muted">{video.channel}. <a className="underline" target="_blank" rel="noreferrer" href={watchUrl(video)}>Open on YouTube</a></p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Field label="Starts at"><input className={inputCls} value={from} onChange={(x) => setFrom(x.target.value)} placeholder="0:12" /></Field>
          <Field label="Ends at"><input className={inputCls} value={to} onChange={(x) => setTo(x.target.value)} placeholder="0:27" /></Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!ok} onClick={() => setPlay({ n: play.n + 1, start: start!, end })}>Try it</Button>
          <Button disabled={!ok} onClick={() => { setDone({ ...done, [id]: `${id} ${start} ${end}` }); setCopied(false); show(LIST[(LIST.findIndex((x) => x.e.id === id) + 1) % LIST.length].e.id) }}>Keep and go to the next</Button>
        </div>
      </Card>
      {lines && <Card><h2 className="font-bold">Your times</h2><pre className="mt-2 whitespace-pre-wrap text-sm text-muted">{lines}</pre><Button className="mt-3" onClick={() => navigator.clipboard?.writeText(lines).then(() => setCopied(true), () => undefined)}>{copied ? 'Copied' : 'Copy them all'}</Button><p className="mt-2 text-sm text-muted">Paste them in the project chat. They are gone when you leave this page.</p></Card>}
    </Screen>
  )
}
