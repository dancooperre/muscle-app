import { useState } from 'react'
import type { Food } from '../data/foods'
import { isLiquid } from '../lib/foods'
import { foodPiece, piecesText, stepPiece } from '../lib/pieces'
import { fmtAmount } from '../lib/units'
import { useStore } from '../store'
import { kcalLine } from './food'
import HowMuch from './HowMuch'
import { Button, Chip, IconButton } from './ui'

const CHOICES: [number, string][] = [[0.25, 'A quarter'], [0.5, 'Half'], [1, '1 whole'], [1.5, '1½'], [2, '2'], [3, '3']]
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** How much of it did they have, in pieces they can picture: half a brownie, 2 cookies. `about` says what one whole one is. */
export default function HowMany({ label, n, one, about, total, onChange }: { label: string; n: number; one: string; about?: string; /** the numbers for what they picked */ total?: string; onChange: (n: number) => void }) {
  return (
    <div role="group" aria-label={label}>
      <p className="font-semibold">{label}</p>
      <div className="mt-2 flex items-center gap-2">
        <IconButton icon="minus" label="Less" disabled={n <= 0.27} onClick={() => onChange(stepPiece(n, false))} />
        <p aria-live="polite" className="min-w-0 flex-1 break-words text-center text-lg font-bold">{cap(piecesText(n, one))}</p>
        <IconButton icon="plus" label="More" disabled={n >= 99} onClick={() => onChange(stepPiece(n, true))} />
      </div>
      <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-2">{CHOICES.map(([x, t]) => <Chip key={x} on={Math.abs(n - x) < 0.02} aria-label={cap(piecesText(x, one))} className="px-2!" onClick={() => onChange(x)}>{t}</Chip>)}</div>
      {total && <p className="mt-3 text-xl font-extrabold tabular-nums">{total}</p>}
      {about && <p className="mt-1 text-sm text-muted">{about}</p>}
    </div>
  )
}

/** The same for a food from our list or one of theirs, saved in grams. Every other measure is one tap away. */
export function FoodPieces({ food, grams, hide, onGrams }: { food: Food; grams: number; hide: boolean; onGrams: (g: number) => void }) {
  const units = useStore((s) => s.units), [exact, setExact] = useState(false), { one, grams: each } = foodPiece(food)
  const facts = [...(food.noSize ? [] : [fmtAmount(each, isLiquid(food) ? 'ml' : 'g', units)]), ...(hide ? [] : [kcalLine(food, each)])]
  return (
    <div>
      {exact ? <HowMuch food={food} grams={grams} onGrams={onGrams} />
        : <HowMany label="How much did you have?" n={grams / each} one={one} onChange={(n) => onGrams(Math.round(n * each * 10) / 10)}
            total={hide ? undefined : cap(kcalLine(food, grams))} about={facts.length ? `${cap(piecesText(1, one)).replace(/^1 /, 'One whole ')} is about ${facts.join(', ')}.${food.noKcal ? '' : ' Yours can be bigger or smaller.'}` : undefined} />}
      {!food.noSize && <Button variant="ghost" size="sm" className="mt-1" onClick={() => setExact(!exact)}>{exact ? 'Pick by the piece' : 'Type an exact amount'}</Button>}
    </div>
  )
}
