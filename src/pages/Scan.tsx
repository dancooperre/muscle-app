import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import FindProduct from '../components/FindProduct'
import PhotoRead, { type PhotoResult } from '../components/PhotoRead'
import FoodSheet, { NumbersForm, OffCredit } from '../components/FoodSheet'
import TeenFood from '../components/TeenFood'
import { Button, Card, Field, LinkButton, Screen, inputCls } from '../components/ui'
import type { Food } from '../data/foods'
import { lookup, readCode } from '../lib/barcode'
import { newId, saveProduct } from '../lib/food'
import { foodFrom, type Label } from '../lib/labelread'
import { readShared } from '../lib/recipe'
import { closeCamera, openCamera, openReader } from '../lib/scanner'
import type { Profile } from '../lib/types'
import { useEat } from '../lib/useEat'
import { isComplete, useStore } from '../store'

export default function Scan() {
  const profile = useStore((s) => s.profile)
  return isComplete(profile) ? <Scanner p={profile} /> : <Navigate to="/quiz" replace />
}
const NO_CAMERA = { denied: 'The camera is turned off for this app. You can allow it in your browser settings, or type the number under the bars below.', none: 'No camera was found. Type the number under the bars below.', failed: 'The camera did not start. Another app may be using it. You can type the number under the bars below.' }
const NOT_FOUND = { unknown: 'Open Food Facts does not have this one yet. Type the numbers from the label once, and it is saved for next time.', offline: 'No internet, so we could not look it up. You can type the numbers from the label.', busy: 'That was a lot of scans in one minute. Wait a moment and try again, or type the numbers from the label.' }

function Scanner({ p }: { p: Profile }) {
  const { food, setFood } = useStore()
  const { date, hide, minor } = useEat(p)
  const nav = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const [on, setOn] = useState(false)
  const [note, setNote] = useState<string>()
  const [typed, setTyped] = useState('')
  const [missing, setMissing] = useState<{ code: string; why: keyof typeof NOT_FOUND }>()
  const [form, setForm] = useState<{ code?: string; label?: Label; name?: string }>()
  const [name, setName] = useState<string>()
  const [open, setOpen] = useState<Food>()
  const products = useRef(food.products)
  useEffect(() => { products.current = food.products })
  const find = async (code: string) => {
    setMissing(undefined); setNote('Looking it up...')
    const r = await lookup(code, products.current)
    setNote(undefined)
    if (r.ok === 'found') { setFood((f) => saveProduct(f, r.food)); setOpen(r.food) } else setMissing({ code, why: r.ok })
  }
  const photo = (r: PhotoResult) => {
    setNote(undefined)
    if (r.kind === 'code') void find(r.code)
    else if (r.kind === 'label') setForm({ code: missing?.code, label: r.label, name })
    else { setName(r.name); setNote('We read the name. Check it below, then tap Search.') }
  }
  const finder = useRef(find)
  useEffect(() => { finder.current = find })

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
            const r = readShared(seen.text, newId())
            if (r) { end(); return nav('/recipes', { state: { shared: r } }) }
            setNote('That QR code is not a recipe from this app.')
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
  }, [on, nav])

  const code = readCode(typed)
  return (
    <Screen title="Scan a food" action={minor ? <LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton> : <LinkButton to="/log" size="sm" icon="back">Log</LinkButton>}>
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
      <p role="status" className="text-sm font-semibold empty:hidden">{note}</p>
      {missing && (
        <Card tone="hero">
          <p className="font-semibold">Barcode {missing.code}</p><p className="mt-1 text-sm">{NOT_FOUND[missing.why]}</p>
          <div className="mt-3 grid gap-2"><Button block onClick={() => setForm({ code: missing.code })}>Type in the label</Button>{missing.why !== 'unknown' && <Button block variant="secondary" onClick={() => void find(missing.code)}>Try again</Button>}</div>
        </Card>
      )}
      <Card help="photo">
        <h2 className="font-bold">Or take a picture</h2>
        <p className="mb-3 mt-1 text-sm">Of the nutrition label, or of the front of the pack. Your phone reads the words itself, and the picture is never sent or saved.</p>
        <PhotoRead start={() => { setOn(false); setNote(undefined) }} onResult={photo} />
      </Card>
      <Card>
        <h2 className="mb-3 font-bold">Search by name</h2>
        <FindProduct key={name} first={name} hide={hide} onPick={(f) => { setFood((s) => saveProduct(s, f)); setOpen(f) }} onType={(x) => setForm({ name: x })} />
      </Card>
      <Card>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (code) { setTyped(''); void find(code) } }}>
          <Field label="Or type the number under the bars" hint={typed.replace(/\D/g, '').length >= 12 && !code ? 'That number does not add up. Check each digit.' : undefined}><input className={inputCls} inputMode="numeric" autoComplete="off" maxLength={20} value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
          <Button type="submit" variant="secondary" block disabled={!code}>Look it up</Button>
        </form>
        <OffCredit />
      </Card>
      {open && minor && <TeenFood food={open} p={p} date={date} onClose={() => setOpen(undefined)} />}
      {open && !minor && <FoodSheet food={open} p={p} date={date} hide={hide} onClose={() => setOpen(undefined)} onAdded={(f) => setNote(`${f.name} added.`)} />}
      {form && <NumbersForm title={form.label ? 'Check the numbers' : 'Type in the label'} code={form.code} start={form.label || form.name ? foodFrom(form.label ?? { n: {}, has: [], odd: false }, form.name) : undefined}
        numbers={form.label?.n} intro={form.label ? (form.label.odd ? 'Some of these do not add up. Compare every number with the label.' : form.label.grams ? 'We read these from your picture. Compare them with the label.' : 'We could not read the serving size. Type it in, and compare the numbers with the label.') : undefined} onClose={() => setForm(undefined)} onSave={(f) => { setFood((s) => saveProduct(s, f)); setForm(undefined); setMissing(undefined); setOpen(f) }} />}
    </Screen>
  )
}
