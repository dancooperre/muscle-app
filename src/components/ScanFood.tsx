import { useEffect, useRef, useState } from 'react'
import FindProduct from './FindProduct'
import PhotoRead, { type PhotoResult } from './PhotoRead'
import { Sheet } from './food'
import { NumbersForm, OffCredit } from './FoodSheet'
import { Button, Card, Field, inputCls } from './ui'
import type { Food, FoodCat } from '../data/foods'
import { codeInLink, lookup, readCode } from '../lib/barcode'
import { newId, saveProduct } from '../lib/food'
import { foodFrom, type Label } from '../lib/labelread'
import { readShared, type Recipe } from '../lib/recipe'
import { closeCamera, openCamera, openReader } from '../lib/scanner'
import { useStore } from '../store'

const NO_CAMERA = { denied: 'The camera is turned off for this app. You can allow it in your browser settings, or type the number under the bars below.', none: 'No camera was found. Type the number under the bars below.', failed: 'The camera did not start. Another app may be using it. You can type the number under the bars below.' }
const NOT_FOUND = { unknown: 'We could not find the numbers for this one.', offline: 'We could not look this one up. Your internet may be off.', busy: 'That was a lot of scans in one minute.' }

interface Props { hide?: boolean; /** the food they scanned, already saved with their products */ onFood: (f: Food) => void; /** a recipe from the QR code of a friend */ onRecipe?: (r: Recipe) => void; said?: string; /** what it most likely is, for numbers they type */ cat?: FoodCat; /** the tap that opened this was for the camera */ camera?: boolean }

/** Every way to find a product: the barcode, a picture, its name, or the number under the bars. Used by the Scan page and wherever a food is added. */
export default function ScanFood({ hide, onFood, onRecipe, said, cat, camera = false }: Props) {
  const { food, setFood } = useStore()
  const video = useRef<HTMLVideoElement>(null)
  const [on, setOn] = useState(camera)
  const [note, setNote] = useState<string>()
  const [typed, setTyped] = useState('')
  const [missing, setMissing] = useState<{ code: string; why: keyof typeof NOT_FOUND; name?: string }>()
  const [form, setForm] = useState<{ code?: string; label?: Label; name?: string }>()
  const [name, setName] = useState<string>()
  const products = useRef(food.products)
  useEffect(() => { products.current = food.products })
  const find = async (code: string) => {
    setMissing(undefined); setNote('Looking it up...')
    const r = await lookup(code, products.current)
    setNote(undefined)
    if (r.ok === 'found') { setFood((f) => saveProduct(f, r.food)); onFood(r.food) } else setMissing({ code, why: r.ok, name: r.name })
  }
  const photo = (r: PhotoResult) => {
    setNote(undefined)
    if (r.kind === 'code') void find(r.code)
    else if (r.kind === 'label') setForm({ code: missing?.code, label: r.label, name: missing?.name ?? name })
    else { setName(r.name); setNote('We read the name. Check it below, then tap Search.') }
  }
  const finder = useRef(find)
  const shared = useRef(onRecipe)
  useEffect(() => { finder.current = find; shared.current = onRecipe })

  // runs only while the camera is open, which always starts with a tap
  useEffect(() => {
    if (!on || !video.current) return
    const v = video.current
    let stop = false, stream: MediaStream | undefined, timer = 0, last = ''
    const end = (text?: string) => { if (!stop) { setOn(false); setNote(text) } }
    void (async () => {
      const s = await openCamera(v)
      if (typeof s === 'string') return end(NO_CAMERA[s])
      stream = s
      if (stop) return closeCamera(s)
      let reader
      try { reader = await openReader() } catch { return end('The barcode reader could not be loaded. Check your internet, or type the number under the bars below.') }
      const look = async () => {
        if (stop) return
        try {
          const seen = await reader.read(v)
          if (stop) return
          if (seen?.format === 'qr_code') {
            const number = codeInLink(seen.text)
            if (number) { navigator.vibrate?.(60); end(); return void finder.current(number) }
            const r = readShared(seen.text, newId())
            if (r && shared.current) { end(); return shared.current(r) }
            setNote(r ? 'That is a recipe. Scan it with Scan a food on the Eat tab.' : 'That QR code has no product number in it. Scan the bars on the pack instead.')
          } else if (seen) {
            const code = readCode(seen.text)
            if (code && code === last) { navigator.vibrate?.(60); end(); return void finder.current(code) } // two reads that agree
            last = code ?? ''
          }
        } catch { /* a frame that could not be read */ }
        timer = window.setTimeout(look, 120)
      }
      void look()
    })()
    const hidden = () => { if (document.hidden) end() }
    document.addEventListener('visibilitychange', hidden)
    return () => { stop = true; clearTimeout(timer); closeCamera(stream); document.removeEventListener('visibilitychange', hidden) }
  }, [on])

  const code = readCode(typed)
  return (
    <>
      <Card>
        <h2 className="mb-1 font-bold">Scan the barcode</h2>
        <p className="text-sm">We look the barcode up at Open Food Facts. Nothing about you is sent, and the camera picture never leaves your phone.</p>
        {on ? (
          <div className="relative mt-3 overflow-hidden rounded-2xl bg-surface2">
            <video ref={video} muted playsInline autoPlay aria-label="Camera" className="aspect-[4/3] w-full object-cover" />
            <div aria-hidden className="absolute inset-x-6 top-1/2 h-24 -translate-y-1/2 rounded-2xl border-4 border-accent" />
          </div>
        ) : null}
        {on ? <><p className="mt-2 text-center text-sm text-muted">Hold the bars inside the box, about a hand away.</p><Button block variant="secondary" className="mt-3" onClick={() => setOn(false)}>Close the camera</Button></>
          : <Button block className="mt-3" onClick={() => { setNote(undefined); setMissing(undefined); setOn(true) }}>Open the camera</Button>}
      </Card>
      <p role="status" className="text-sm font-semibold empty:hidden">{note ?? said}</p>
      {missing && (
        <Card tone="hero">
          <h2 className="break-words font-bold">{missing.name ?? `Barcode ${missing.code}`}</h2>
          <p className="mb-3 mt-1 text-sm">{NOT_FOUND[missing.why]} Take a picture of the nutrition facts, and your phone fills in the numbers. You only do this once: next time it is saved.</p>
          <PhotoRead facts onResult={photo} />
          <div className="mt-2 grid gap-2"><Button block variant="ghost" onClick={() => setForm({ code: missing.code, name: missing.name })}>Type it in instead</Button>{missing.why !== 'unknown' && <Button block variant="secondary" onClick={() => void find(missing.code)}>Try again</Button>}</div>
        </Card>
      )}
      {!missing && <Card help="photo">
        <h2 className="font-bold">Or take a picture</h2>
        <p className="mb-3 mt-1 text-sm">Of the nutrition label, or of the front of the pack. Your phone reads the words itself, and the picture is never sent or saved.</p>
        <PhotoRead start={() => { setOn(false); setNote(undefined) }} onResult={photo} />
      </Card>}
      <Card>
        <h2 className="mb-3 font-bold">Search by name</h2>
        <FindProduct key={name} first={name} hide={hide} onPick={(f) => { setFood((s) => saveProduct(s, f)); onFood(f) }} onType={(x) => setForm({ code: missing?.code, name: x })} />
      </Card>
      <Card>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (code) { setTyped(''); void find(code) } }}>
          <Field label="Or type the number under the bars" hint={typed.replace(/\D/g, '').length >= 12 && !code ? 'That number does not add up. Check each digit.' : undefined}><input className={inputCls} inputMode="numeric" autoComplete="off" maxLength={20} value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
          <Button type="submit" variant="secondary" block disabled={!code}>Look it up</Button>
        </form>
        <OffCredit />
      </Card>
      {form && <NumbersForm title={form.label ? 'Check the numbers' : 'Type in the label'} code={form.code} start={form.label || form.name ? foodFrom(form.label ?? { n: {}, has: [], odd: false }, form.name, cat) : undefined} cat={cat}
        numbers={form.label?.n} intro={form.label ? (form.label.odd ? 'Some of these do not add up. Compare every number with the label.' : form.label.grams ? 'We read these from your picture. Compare them with the label.' : 'We could not read the serving size. Type it in, and compare the numbers with the label.') : undefined} onClose={() => setForm(undefined)} onSave={(f) => { setFood((s) => saveProduct(s, f)); setForm(undefined); setMissing(undefined); onFood(f) }} />}
    </>
  )
}

/** The same, on top of the screen where they are adding something. It closes with the food they found. */
export function ScanSheet({ title = 'Scan a package', hide, onFood, onClose }: { title?: string; hide?: boolean; onFood: (f: Food) => void; onClose: () => void }) {
  return <Sheet title={title} onClose={onClose}><ScanFood hide={hide} onFood={onFood} /></Sheet>
}
