import { useMemo, type CSSProperties } from 'react'

const COLORS = ['var(--color-accent)', 'var(--color-text)', 'var(--color-muted)', 'var(--color-accent)', 'var(--color-danger)']
/** Falls once and is gone. Hidden for people who asked their phone for less motion (index.css). */
export default function Confetti({ pieces }: { pieces: number }) {
  const list = useMemo(() => Array.from({ length: pieces }, (_, k) => ({
    left: `${(k * 61.8) % 100}%`, background: COLORS[k % COLORS.length], width: 6 + (k % 4) * 2, height: 10 + (k % 3) * 4, borderRadius: k % 5 === 0 ? '50%' : 2,
    animationDelay: `${((k * 37) % 100) / 100 * (pieces > 60 ? 1.6 : 0.6)}s`, animationDuration: `${2.2 + ((k * 53) % 100) / 60}s`, '--drift': `${((k * 29) % 120) - 60}px`, '--spin': `${360 + ((k * 71) % 720)}deg`,
  } as CSSProperties)), [pieces])
  return <div aria-hidden className="confetti pointer-events-none fixed inset-0 overflow-hidden">{list.map((style, k) => <i key={k} style={style} />)}</div>
}
