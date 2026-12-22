import { useState } from 'react'
import { useStore } from '../store'
import type { Units } from '../lib/types'
import PlateCalc, { sideText } from './PlateCalc'

/** "Each side: 45 + 10 lb" under a barbell weight. Tap it for the plate calculator. */
export default function PlateLine({ kg, units }: { kg: number; units: Units }) {
  const plates = useStore((s) => s.profile.platesKg) ?? []
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 w-full text-center text-base font-semibold text-accent underline decoration-accent/40 underline-offset-4">{sideText(kg, plates, units) ?? 'Which plates?'}</button>
      {open && <PlateCalc start={kg} platesKg={plates} units={units} onClose={() => setOpen(false)} />}
    </>
  )
}
