import { useEffect, useRef } from 'react'
import { showGlance } from '../lib/glance'
import type { Profile } from '../lib/types'
import { useGlance } from '../lib/useGlance'
import { isComplete, useStore } from '../store'

/** Keeps the number on the icon or the card in the notifications the same as the app. */
export default function GlanceSync() {
  const { profile, prefs } = useStore()
  return prefs.glance && isComplete(profile) ? <Sync p={profile} /> : null
}
function Sync({ p }: { p: Profile }) {
  const { today, cards, left } = useGlance(p), shown = useRef('')
  useEffect(() => {
    const now = JSON.stringify([today, cards, left])
    if (now === shown.current) return
    const t = setTimeout(() => { shown.current = now; void showGlance(today, cards, left) }, 800)
    return () => clearTimeout(t)
  }, [today, cards, left])
  return null
}
