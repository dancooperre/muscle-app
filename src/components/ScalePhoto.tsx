import { useEffect, useRef, useState } from 'react'
import type { ScaleNumber } from '../data/scale'
import { readSpots } from '../lib/readpack'
import { boxesOf, readScale } from '../lib/scaleread'
import type { Units } from '../lib/types'
import { Reading } from './PhotoRead'
import { Button } from './ui'

export type Boxes = ReturnType<typeof boxesOf>
const TROUBLE = { empty: 'We could not find scale numbers on that picture. Use a screenshot where the names and the numbers both show, or type them in.', failed: 'The reader could not be loaded. Check your internet and try again, or type them in.', picture: 'This picture could not be opened. Try another one.' }

/** A screenshot of the app of their scale fills in the form. It is read on the phone, never sent and not kept. */
export default function ScalePhoto({ list, units, lastKg, onRead }: { list: ScaleNumber[]; units: Units; lastKg?: number; onRead: (b: Boxes) => void }) {
  const [part, setPart] = useState<number>(), [said, setSaid] = useState<string>(), file = useRef<HTMLInputElement>(null), here = useRef(true)
  useEffect(() => { here.current = true; return () => { here.current = false; void import('../lib/ocr').then((m) => m.closeOcr()); void import('../lib/reader').then((m) => m.closeReader()) } }, [])
  const read = async (f: File | undefined) => {
    if (!f) return
    setSaid(undefined); setPart(0)
    const end = (text: string, b?: Boxes) => { if (!here.current) return; setPart(undefined); setSaid(text); if (b) onRead(b) }
    let img: ImageBitmap | undefined
    try {
      try { img = await createImageBitmap(f, { imageOrientation: 'from-image' }) } catch { return end(TROUBLE.picture) }
      const b = boxesOf(readScale(await readSpots(img, (x) => { if (here.current) setPart(x) }), lastKg), list, units), n = Object.keys(b.text).length + (b.weight ? 1 : 0)
      if (n) end(`We filled in ${n} ${n === 1 ? 'number' : 'numbers'}. Check ${n === 1 ? 'it' : 'them'} and the day, then tap Save.`, b); else end(TROUBLE.empty)
    } catch { end(TROUBLE.failed) } finally { img?.close() }
  }
  const busy = part !== undefined
  return (
    <div className="mb-4">
      <input ref={file} type="file" accept="image/*" className="hidden" aria-label="Choose a screenshot of your scale's app" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void read(f) }} />
      <Button variant="secondary" block disabled={busy} onClick={() => file.current?.click()}>{busy ? 'Reading...' : 'Fill in from a screenshot'}</Button>
      <div role="status">{busy && <Reading part={part} />}{said && <p className="mt-2 text-sm font-semibold">{said}</p>}</div>
      {!busy && !said && <p className="mt-2 text-sm text-muted">Use a screenshot of your scale's app. It stays on your phone. Or type the numbers below.</p>}
    </div>
  )
}
