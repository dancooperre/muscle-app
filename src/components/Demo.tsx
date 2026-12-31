import { useEffect, useRef, useState } from 'react'
import { clipFor, embedUrl, searchUrl, videoFor, watchUrl, type Demo as DemoInfo, type Video } from '../data/demos'
import type { Exercise } from '../data/exercises'
import { Sheet } from './food'
import Icon from './Icon'
import { FORM_OF, planFor } from '../data/form'
import { useStore } from '../store'
import { Button, LinkButton, Segmented, cx } from './ui'

type Clip = Extract<DemoInfo, { type: 'clip' }>

const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
let mp4: boolean | undefined
const canMp4 = () => (mp4 ??= document.createElement('video').canPlayType('video/mp4; codecs="avc1.640016"') !== '')

/**
 * One looping, silent clip. It downloads only once it is on screen, stops when it is not, and shows the still picture
 * while loading, offline, or when the phone asks for less motion. Tap to pause.
 * The file is fetched whole (it is small), so the offline copy also works on iPhone, which asks for video in pieces.
 */
export function DemoClip({ clip, name, className }: { clip: Clip; name: string; className?: string }) {
  const box = useRef<HTMLButtonElement>(null), video = useRef<HTMLVideoElement>(null)
  const [seen, setSeen] = useState(false)
  const [url, setUrl] = useState<string>()
  const [stopped, setStopped] = useState(calm)
  const visible = useRef(false), wanted = useRef(!stopped)
  const sync = () => { const v = video.current; if (!v) return; if (visible.current && wanted.current) v.play().catch(() => setStopped(true)); else v.pause() }

  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => { visible.current = e.isIntersecting; if (e.isIntersecting) setSeen(true); sync() }, { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!seen) return
    let gone = false, made: string | undefined
    fetch(canMp4() ? clip.src : clip.webm).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('no clip')))).then((b) => { if (!gone) { made = URL.createObjectURL(b); setUrl(made) } }).catch(() => undefined)
    return () => { gone = true; if (made) URL.revokeObjectURL(made); setUrl(undefined) }
  }, [seen, clip.src, clip.webm])

  const toggle = () => { wanted.current = stopped; setStopped(!stopped); sync() }
  return (
    <button ref={box} type="button" onClick={toggle} aria-label={`${name} demo. ${stopped ? 'Play' : 'Pause'}`} className={cx('relative block aspect-square overflow-hidden rounded-2xl bg-surface2', className)}>
      {seen && <img src={clip.poster} alt="" className="absolute inset-0 size-full object-cover" />}
      {url && <video ref={video} src={url} muted loop playsInline autoPlay={!stopped} disablePictureInPicture aria-hidden onLoadedData={sync} className="absolute inset-0 size-full object-cover" />}
      {stopped && <span aria-hidden className="absolute inset-0 flex items-center justify-center"><span className="flex size-12 items-center justify-center rounded-full bg-bg/80 text-text"><Icon name="play" size={22} /></span></span>}
    </button>
  )
}

/** YouTube is only loaded after a tap, from the address that sets no cookies until the video plays. Only the exercise part plays; the whole video is a link beside it. */
function HowTo({ demo, name }: { demo: Exclude<DemoInfo, { type: 'clip' }>; name: string }) {
  const [plays, setPlays] = useState(0)
  const link = 'inline-flex min-h-11 items-center text-sm font-semibold text-accent underline'
  if (demo.type === 'search') return <a className={link} target="_blank" rel="noreferrer" href={searchUrl(name)}>Find a how-to on YouTube</a>
  if (!plays) return <Button size="sm" variant="secondary" icon="play" onClick={() => setPlays(1)}>{demo.endSeconds ? `Watch how-to, ${demo.endSeconds - demo.startSeconds} seconds` : 'Watch how-to'}</Button>
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return <p role="status" className="text-sm text-muted">The video needs internet. The written steps work without it.</p>
  return (
    <div>
      <iframe key={plays} title={`How to: ${name}`} className="aspect-video w-full rounded-2xl border-0 bg-surface2" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" src={embedUrl(demo)} />
      <p className="mt-1 text-xs text-muted">Video by {demo.channel} on YouTube.</p>
      <div className="flex flex-wrap items-center gap-x-4">
        {demo.endSeconds && <Button size="sm" variant="ghost" icon="undo" onClick={() => setPlays(plays + 1)}>Play again</Button>}
        <a className={link} target="_blank" rel="noreferrer" href={watchUrl(demo)}>Watch the full video</a>
        <a className={link} target="_blank" rel="noreferrer" href={searchUrl(name)}>Not working? Search YouTube</a>
      </div>
    </div>
  )
}

/** Our animation or a real person: they choose. The animation comes first, because it is short and works offline. */
function Pick({ ex, video, clip, name, className }: { ex?: Exercise; video?: Video; clip: Clip; name: string; className?: string }) {
  const [real, setReal] = useState(false)
  const film = ex ? !ex.custom && (videoFor(ex.id) ?? { type: 'search' as const }) : video
  if (!film) return <DemoClip clip={clip} name={name} className={className} />
  return (
    <div className="space-y-2">
      <Segmented label="Kind of demo" value={real ? 'real' : 'clip'} onChange={(v) => setReal(v === 'real')} options={[{ v: 'clip', label: 'Animation' }, { v: 'real', label: 'Real video' }]} />
      {real ? <HowTo demo={film} name={name} /> : <DemoClip clip={clip} name={name} className={className} />}
    </div>
  )
}

/** Only for exercises the camera has rules for. */
function FormLink({ ex }: { ex?: Exercise }) {
  const note = useStore((s) => (ex ? s.form[ex.id] : undefined))
  if (!ex || !Object.hasOwn(FORM_OF, ex.id)) return null
  const fix = planFor(ex.id)?.rules.find((r) => r.id === note?.fix)?.fix
  return <div className="space-y-2">{fix && <p className="text-sm"><span className="font-semibold">Last form check:</span> {fix}</p>}<LinkButton to={`/form/${ex.id}`} size="sm" block>Check my form with the camera</LinkButton></div>
}

const Cues = ({ cues, big }: { cues: string[]; big?: boolean }) => (
  <ul className={cx('space-y-1', big ? 'text-lg' : 'text-sm')}>{cues.map((c) => <li key={c} className="flex gap-2"><span aria-hidden className="text-accent">•</span><span>{c}</span></li>)}</ul>
)

/** The demo with its short cues. `video` is the real one for a move that is not an exercise, such as a stretch. `compact` is the gym mode version: a small clip beside the cues, with a button to see it big. */
export default function Demo({ ex, name: given, clip: other, video, cues: own, compact, className }: { ex?: Exercise; name?: string; clip?: Clip; video?: Video; cues?: string[]; compact?: boolean; className?: string }) {
  const [big, setBig] = useState(false)
  const demo = ex?.demo ?? other, name = ex?.name ?? given ?? '', cues = own ?? ex?.cues ?? []
  if (!demo) return null
  if (demo.type !== 'clip') return <div className={cx('space-y-2', className)}><Cues cues={cues} big={compact} /><HowTo demo={demo} name={name} /></div>
  if (!compact) return <div className={cx('space-y-2', className)}><Pick ex={ex} video={video} clip={demo} name={name} className="w-full" /><Cues cues={cues} /><FormLink ex={ex} /></div>
  return (
    <div className={cx('flex items-center gap-3', className)}>
      <DemoClip key={demo.src} clip={demo} name={name} className="w-32 shrink-0" />
      <div className="min-w-0 flex-1"><Cues cues={cues} big /><Button size="sm" variant="ghost" className="mt-1" onClick={() => setBig(true)}>{video ? 'Bigger, or a real video' : 'See it bigger'}</Button></div>
      {big && <Sheet title={name} onClose={() => setBig(false)}><Pick ex={ex} video={video} clip={demo} name={name} className="w-full" /><Cues cues={ex?.cues ?? cues} big /><FormLink ex={ex} /></Sheet>}
    </div>
  )
}

/** A stretch, easy move or foam roll: our animation, with a real video one tap away. */
export const MoveDemo = ({ id, name, className }: { id: string; name: string; className?: string }) => <Demo clip={clipFor(id)} video={videoFor(id)} name={name} compact className={className} />
