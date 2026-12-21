import { useState } from 'react'
import { useStore } from '../store'

/** In-app reminder: shows when the app opens, if "In-app" is one of the chosen options. */
export default function ReminderBanner({ text }: { text: string }) {
  const methods = useStore((s) => s.profile.remindMethods) ?? []
  const [hidden, setHidden] = useState(false)
  if (hidden || !methods.includes('inapp')) return null
  return (
    <div role="status" className="flex items-start justify-between gap-3 rounded-2xl border border-accent/50 bg-accent/10 p-4 text-sm">
      <p>🔔 {text}</p>
      <button onClick={() => setHidden(true)} aria-label="Dismiss reminder" className="-m-2 min-h-11 min-w-11 text-lg text-muted">✕</button>
    </div>
  )
}
