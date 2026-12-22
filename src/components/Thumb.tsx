import type { Exercise } from '../data/exercises'
import Icon from './Icon'

/** The small picture of an exercise in a list. */
export default function Thumb({ ex }: { ex: Exercise }) {
  return ex.demo?.type === 'clip'
    ? <img src={ex.demo.poster} alt="" loading="lazy" width={48} height={48} className="size-12 shrink-0 rounded-xl object-cover" />
    : <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface2 text-muted"><Icon name="workout" size={18} /></span>
}
