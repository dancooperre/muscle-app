import { useEffect, useRef, useState } from 'react'
import { searchUrl, type Demo as DemoInfo } from '../data/demos'
import type { Exercise } from '../data/exercises'
import { Sheet } from './food'
import Icon from './Icon'
import { Button, cx } from './ui'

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

/** YouTube is only loaded after a tap, from the address that sets no cookies until the video plays. */
function HowTo({ demo, name }: { demo: Exclude<DemoInfo, { type: 'clip' }>; name: string }) {
  const [on, setOn] = useState(false)
  const search = <a className="inline-flex min-h-11 items-center text-sm font-semibold text-accent underline" target="_blank" rel="noreferrer" href={searchUrl(name)}>{demo.type === 'search' ? 'Find a how-to on YouTube' : 'Not working? Search YouTube'}</a>
  if (demo.type === 'search') return search
  if (!on) return <Button size="sm" variant="secondary" icon="play" onClick={() => setOn(true)}>Watch how-to</Button>
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return <p role="status" className="text-sm text-muted">The video needs internet. The written steps work without it.</p>
  return (
    <div>
      <iframe title={`How to: ${name}`} className="aspect-video w-full rounded-2xl border-0 bg-surface2" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin"
        src={`https://www.youtube-nocookie.com/embed/${demo.videoId}?autoplay=1&mute=1&playsinline=1&rel=0&start=${demo.startSeconds}`} />
      <p className="mt-1 text-xs text-muted">Video by {demo.channel} on YouTube.</p>
      {search}
    </div>
  )
}

const Cues = ({ cues, big }: { cues: string[]; big?: boolean }) => (
  <ul className={cx('space-y-1', big ? 'text-lg' : 'text-sm')}>{cues.map((c) => <li key={c} className="flex gap-2"><span aria-hidden className="text-accent">•</span><span>{c}</span></li>)}</ul>
)

/** The demo with its short cues. `compact` is the gym mode version: a small clip beside the cues, with a button to see it big. */
export default function Demo({ ex, name: given, clip: other, cues: own, compact, className }: { ex?: Exercise; name?: string; clip?: Clip; cues?: string[]; compact?: boolean; className?: string }) {
  const [big, setBig] = useState(false)
  const demo = ex?.demo ?? other, name = ex?.name ?? given ?? '', cues = own ?? ex?.cues ?? []
  if (!demo) return null
  if (demo.type !== 'clip') return <div className={cx('space-y-2', className)}><Cues cues={cues} big={compact} /><HowTo demo={demo} name={name} /></div>
  if (!compact) return <div className={cx('space-y-2', className)}><DemoClip clip={demo} name={name} className="w-full" /><Cues cues={cues} /></div>
  return (
    <div className={cx('flex items-center gap-3', className)}>
      <DemoClip key={demo.src} clip={demo} name={name} className="w-32 shrink-0" />
      <div className="min-w-0 flex-1"><Cues cues={cues} big /><Button size="sm" variant="ghost" className="mt-1" onClick={() => setBig(true)}>See it bigger</Button></div>
      {big && <Sheet title={name} onClose={() => setBig(false)}><DemoClip clip={demo} name={name} className="w-full" /><Cues cues={ex?.cues ?? cues} big /></Sheet>}
    </div>
  )
}
