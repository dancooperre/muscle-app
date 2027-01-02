import { useMemo, useState } from 'react'
import { dayPicture } from '../lib/inplan'
import type { Profile } from '../lib/types'
import type { DayPlan } from '../lib/week'
import { useStore } from '../store'
import { DemoClip } from './Demo'
import Icon from './Icon'

/** What is coming, as a picture: the first exercise of today. A tap plays its clip. */
export default function WorkPicture({ p, day }: { p: Profile; day: DayPlan }) {
  const s = useStore(), [play, setPlay] = useState(false)
  const pic = useMemo(() => dayPicture(p, { ...s, rotate: s.prefs.rotate !== false }, day, new Date()), [p, s, day])
  const clip = pic?.ex.demo?.type === 'clip' ? pic.ex.demo : undefined
  if (!pic || !clip) return null
  const name = `${play ? 'Close' : 'Play'} the clip of ${pic.ex.name}`
  if (play) return (
    <div className="relative mb-4">
      <DemoClip clip={clip} name={pic.ex.name} className="w-full" />
      <button type="button" aria-expanded aria-label={name} onClick={() => setPlay(false)} className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-full bg-bg/80 text-text"><Icon name="x" size={20} /></button>
      <p className="mt-2 text-sm font-semibold">{pic.ex.name}</p>
    </div>
  )
  return (
    <>
      <button type="button" aria-expanded={false} aria-label={name} onClick={() => setPlay(true)} className="relative float-right -mt-1 ml-3 size-24 overflow-hidden rounded-2xl active:scale-[.97]">
        <img src={clip.poster} alt="" width={96} height={96} className="size-full object-cover" />
        <span aria-hidden className="absolute bottom-1 right-1 flex size-7 items-center justify-center rounded-full bg-bg/80 text-accent"><Icon name="play" size={16} /></span>
      </button>
      {pic.sure && <span className="sr-only">First up: {pic.ex.name}</span>}
    </>
  )
}
