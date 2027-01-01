import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { nickFor } from '../data/badgeart'
import type { Badge } from '../lib/milestones'
import { Medal } from './badges'
import { Button } from './ui'

/** One badge, big: what it was for and when, or how to earn it. */
export default function BadgeSheet({ badge, locked, text, note, onClose }: { badge: Pick<Badge, 'id' | 'kind' | 'size' | 'name'>; locked?: boolean; text: string; note?: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    box.current?.focus()
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); back?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(
    <div className="safe-x fixed inset-0 z-[120] overflow-y-auto bg-bg">
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="one-badge" className="rise mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-5 py-8 text-center outline-none">
        <div>
          <Medal badge={badge} large={!locked} locked={locked} className={locked ? 'mx-auto size-44' : undefined} />
          <h2 id="one-badge" className="mt-4 text-2xl font-extrabold">{badge.name}</h2>
          {nickFor(badge.id) && <p className="text-lg font-semibold text-muted">{nickFor(badge.id)}</p>}
          <p className="mt-2">{text}</p>
          {note && <p className="mt-2 font-semibold text-accent">{note}</p>}
        </div>
        <Button size="lg" block onClick={onClose}>Close</Button>
      </div>
    </div>, document.body)
}
