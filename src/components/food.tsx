import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Food } from '../data/foods'
import { foodScore, noScoreWhy, type Label } from '../lib/foodScore'
import { isLiquid, portionText } from '../lib/foods'
import { foodPiece, piecesText } from '../lib/pieces'
import type { Goal, Units } from '../lib/types'
import { fmtAmount } from '../lib/units'
import { FoodAllergy } from './Allergy'
import Icon from './Icon'
import { IconButton, cx } from './ui'

const TONE: Record<Label, string> = { Great: 'bg-accent text-accent-ink', Good: 'bg-accent/15 text-accent', 'Now and then': 'bg-surface2 text-text', Treat: 'bg-surface2 text-muted' }
/** Always the word with the number, never colour alone. With numbers hidden, only the word. */
export function ScoreBadge({ food, goal, hide }: { food: Food; goal: Goal; hide?: boolean }) {
  const s = foodScore(food, goal)
  return s ? <span className={cx('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums', TONE[s.label])}>{!hide && <span>{s.score}</span>}{s.label}</span> : null
}
export const scoreWhy = (f: Food, goal: Goal): string => foodScore(f, goal)?.why ?? noScoreWhy(f)
export const amountOf = (f: Food, grams: number, u: Units): string => { if (f.noSize) return piecesText(grams / foodPiece(f).grams, foodPiece(f).one); const p = portionText(f, grams), a = fmtAmount(grams, isLiquid(f) ? 'ml' : 'g', u); return p && p !== '100 g' ? `${p} (${a})` : a }
export const kcalLine = (f: Food, grams: number): string => f.noKcal ? 'not counted, we do not know the calories' : `${Math.round((f.per.kcal * grams) / 100).toLocaleString()} kcal, ${Math.round((f.per.protein * grams) / 100)} g protein`

/** One food: tap the name for details, tap + to add the usual portion and stay on the list. */
export function FoodRow({ food, grams, units, goal, hide, onOpen, onAdd, added }: { food: Food; grams: number; units: Units; goal: Goal; hide?: boolean; onOpen: () => void; onAdd: () => void; added?: number }) {
  return (
    <li className="flex items-center gap-2 py-1.5">
      <button onClick={onOpen} className="min-h-14 min-w-0 flex-1 break-words text-left">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="min-w-0 break-words font-semibold">{food.name}</span><ScoreBadge food={food} goal={goal} hide={hide} /></span>
        <span className="block text-sm text-muted">{amountOf(food, grams, units)}{!hide && `, ${kcalLine(food, grams)}`}</span><FoodAllergy food={food} />
      </button>
      <button onClick={onAdd} aria-label={`Add ${food.name}`} className={cx('flex size-11 shrink-0 items-center justify-center rounded-full border transition active:scale-95', added ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{added ? <span className="flex items-center text-sm font-bold"><Icon name="check" size={16} />{added > 1 && added}</span> : <Icon name="plus" size={20} />}</button>
    </li>
  )
}

/** A full-screen page on top of the current one. Escape and the back arrow close it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null), box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, old = document.body.style.overflow
    ref.current?.focus(); document.body.style.overflow = 'hidden'
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && [...document.querySelectorAll('[role=dialog]')].at(-1) === box.current) close.current() } // only the sheet on top
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = old; before?.focus?.() }
  }, [])
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[110] safe-x overflow-y-auto overscroll-contain bg-bg text-text">
      <div className="mx-auto w-full max-w-md px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <header className="mb-4 flex items-center gap-3"><IconButton icon="back" label="Close" onClick={onClose} /><h1 ref={ref} tabIndex={-1} className="min-w-0 flex-1 break-words text-xl font-extrabold leading-tight outline-none">{title}</h1></header>
        <div className="space-y-4">{children}</div>
      </div>
    </div>
  )
}

/** Daily Fuel. It only ever fills up. */
export function FuelRing({ total, hide, easy }: { total: number; hide?: boolean; easy?: boolean }) {
  const R = 52, C = 2 * Math.PI * R
  const word = total >= 100 ? 'Full' : total >= 80 ? 'On target' : total >= 50 ? 'Over halfway' : total > 0 ? 'Filling up' : 'Ready to fill'
  return (
    <div role="img" aria-label={hide ? `Daily fuel: ${word}` : `Daily fuel ${total} of 100. ${word}`} className="relative size-32 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={R} fill="none" strokeWidth="12" className="stroke-surface2" />
        {total > 0 && <circle cx="60" cy="60" r={R} fill="none" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(100, total) / 100)} className="stroke-accent transition-all duration-500" />}
      </svg>
      <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {!hide && <span className="text-3xl font-extrabold leading-none tabular-nums">{total}</span>}
        <span className={cx('px-5 leading-tight', hide ? 'text-sm font-bold' : 'mt-1 text-xs text-muted')}>{easy && !hide ? 'protein' : word}</span>
      </div>
    </div>
  )
}

export function useAdded() {
  const [added, setAdded] = useState<Record<string, number>>({})
  return { added, bump: (id: string) => setAdded((a) => ({ ...a, [id]: (a[id] ?? 0) + 1 })), total: Object.values(added).reduce((a, b) => a + b, 0) }
}
