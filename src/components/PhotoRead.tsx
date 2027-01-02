import { useEffect, useRef, useState } from 'react'
import { codeInText } from '../lib/barcode'
import { isLabel, namesOn, type Label } from '../lib/labelread'
import { readPack } from '../lib/readpack'
import { Button } from './ui'

export type PhotoResult = { kind: 'code'; code: string } | { kind: 'label'; label: Label } | { kind: 'name'; name: string }
const TROUBLE = { numbers: 'We could not find the numbers. Get the whole nutrition facts box in the picture, close up and in good light.', empty: 'We could not read that one. Fill the picture with the bars or the label, hold still, and use good light.', failed: 'The label reader could not be loaded. Check your internet and try again.', picture: 'This picture could not be opened. Try another one.' }

/** What shows while a picture is read. */
export const Reading = ({ part }: { part: number }) => <><p className="mt-3 text-sm">Reading your picture on this phone. The first time takes a little longer.</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-surface2"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${Math.max(5, part * 100)}%` }} /></div></>

/** One photo of a pack. We look for a barcode first, then for the numbers on the label, then for the name on the front. */
export default function PhotoRead({ onResult, start, facts }: { onResult: (r: PhotoResult) => void; start?: () => void; /** only the nutrition facts count: a barcode on the same picture is passed over */ facts?: boolean }) {
  const [part, setPart] = useState<number>(), [wrong, setWrong] = useState<keyof typeof TROUBLE>()
  const camera = useRef<HTMLInputElement>(null), library = useRef<HTMLInputElement>(null), here = useRef(true)
  useEffect(() => { here.current = true; return () => { here.current = false; void import('../lib/ocr').then((m) => m.closeOcr()); void import('../lib/reader').then((m) => m.closeReader()) } }, [])

  const read = async (file: File | undefined) => {
    if (!file) return
    start?.(); setWrong(undefined); setPart(0)
    const end = (r?: PhotoResult, w?: keyof typeof TROUBLE) => { if (here.current) { setPart(undefined); if (r) onResult(r); else setWrong(w) } }
    let img: ImageBitmap | undefined
    try {
      try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }) } catch { return end(undefined, 'picture') }
      const code = facts ? undefined : await (await import('../lib/codephoto')).codeOnPhoto(img)
      if (code) return end({ kind: 'code', code })
      const { first, label } = await readPack(img, (x) => { if (here.current) setPart(x) })
      if (isLabel(label)) return end({ kind: 'label', label })
      if (facts) return end(undefined, 'numbers')
      const under = codeInText(first.text)
      if (under) return end({ kind: 'code', code: under })
      const name = namesOn(first.words)
      end(name ? { kind: 'name', name } : undefined, 'empty')
    } catch { end(undefined, 'failed') } finally { img?.close() }
  }
  const pick = (x: HTMLInputElement) => { const f = x.files?.[0]; x.value = ''; void read(f) }
  const busy = part !== undefined
  return (
    <div>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" aria-label={facts ? 'Picture of the nutrition facts' : 'Take a picture'} onChange={(e) => pick(e.target)} />
      <input ref={library} type="file" accept="image/*" className="hidden" aria-label={facts ? 'Choose a picture of the nutrition facts' : 'Choose a picture'} onChange={(e) => pick(e.target)} />
      <div className={facts ? 'grid gap-2' : 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2'}>
        <Button disabled={busy} onClick={() => camera.current?.click()}>{busy ? 'Reading...' : facts ? 'Take a picture of the nutrition facts' : 'Take a picture'}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => library.current?.click()}>Choose a picture</Button>
      </div>
      <div role="status">
        {busy && <Reading part={part} />}
        {wrong && <p className="mt-3 text-sm font-semibold">{TROUBLE[wrong]}</p>}
      </div>
    </div>
  )
}
