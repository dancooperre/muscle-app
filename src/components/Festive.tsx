import { useFestive } from '../lib/festive'
import Pile from './Pile'
import Stage from './Stage'

/** A holiday look: the scene along the top of every page, and what falls and piles up at the bottom. Only for show: no taps, nothing read out. */
export default function Festive({ pile }: { pile: boolean }) {
  const { now } = useFestive()
  if (!now) return null
  return (
    <div aria-hidden data-festive={now} className="pointer-events-none">
      <Stage id={now} />
      {pile && <Pile key={now} id={now} />}
    </div>
  )
}
