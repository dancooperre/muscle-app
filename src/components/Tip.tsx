import { TIPS, type TipId } from '../data/help'
import { useStore } from '../store'
import Icon from './Icon'

/** One short tip the first time someone opens something. "Got it" closes it for good. The first unseen one shows. */
export default function Tip({ ids }: { ids: TipId[] }) {
  const { help, setHelp } = useStore()
  const id = ids.find((t) => !help.tips.includes(t))
  if (!id) return null
  return (
    <div role="note" className="flex flex-wrap items-center justify-end gap-2 rounded-2xl border border-accent/40 bg-accent/10 py-2 pl-3 pr-2 text-left text-sm">
      <Icon name="info" size={18} className="shrink-0 text-accent" />
      <p className="min-w-[min(100%,9rem)] flex-1">{TIPS[id]}</p>
      <button className="min-h-11 shrink-0 rounded-xl px-3 font-semibold text-accent" onClick={() => setHelp({ tips: [...help.tips, id] })}>Got it</button>
    </div>
  )
}
