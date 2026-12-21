import { useState } from 'react'
import { useStore } from '../store'
import Icon from './Icon'

/** In-app reminder: shows when the app opens, if "In app" is one of the chosen options. */
export default function ReminderBanner({ text }: { text: string }) {
  const methods = useStore((s) => s.profile.remindMethods) ?? []
  const [hidden, setHidden] = useState(false)
  if (hidden || !methods.includes('inapp')) return null
  return (
    <div role="status" className="flex items-center gap-3 rounded-3xl border border-accent/40 bg-accent/10 py-2 pl-4 pr-1 text-sm">
      <Icon name="bell" size={18} className="text-accent" />
      <p className="flex-1">{text}</p>
      <button onClick={() => setHidden(true)} aria-label="Dismiss reminder" className="flex size-11 items-center justify-center text-muted"><Icon name="x" size={18} /></button>
    </div>
  )
}
