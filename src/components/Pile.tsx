import { useEffect, useRef } from 'react'
import type { SeasonId } from '../data/holidays'
import { STEP, fill, fullness, heightAt, land, newHeap } from '../lib/heap'
import { season } from '../lib/holidays'

type Bit = { x: number; y: number; r: number; v: number; sway: number; phase: number; turn: number; spin: number; c: string }
/** How many it takes to fill the heap, and how many are in the air. */
const SNOW = { all: 480, air: 60, top: 46 }, REST = { all: 130, air: 22, top: 26 }
/** Shapes about 2 wide, around 0,0. They are made bigger when they are drawn. */
const SHAPE: Record<string, string> = {
  leaf: 'M0-1.2L.3-.6.8-.8.7-.2 1.2 0 .6.4.7.9.1.7 0 1.3-.1.7-.7.9-.6.4-1.2 0-.7-.2-.8-.8-.3-.6Z',
  petal: 'M0-1C.9-.6.9.5 0 1-.9.5-.9-.6 0-1Z',
  heart: 'M0 1C-1.6 0-1.2-1.1-.5-1 0-.9 0-.5 0-.4 0-.5 0-.9.5-1 1.2-1.1 1.6 0 0 1Z',
  clover: 'M0 0C-.9-.2-.9-1.1-.3-1.1 0-1.1 0-.8 0-.7 0-.8 0-1.1.3-1.1.9-1.1.9-.2 0 0 .2-.9 1.1-.9 1.1-.3 1.1 0 .8 0 .7 0 .8 0 1.1 0 1.1.3 1.1.9.2.9 0 0 .9.2.9 1.1.3 1.1 0 1.1 0 .8 0 .7 0 .8 0 1.1-.3 1.1-.9 1.1-.9.2 0 0-.2.9-1.1.9-1.1.3-1.1 0-.8 0-.7 0-.8 0-1.1 0-1.1-.3-1.1-.9-.2-.9 0 0Z',
  paper: 'M-1-.55H1V.55H-1Z',
  candy: 'M-.55 0-1.3-.6V.6ZM.55 0 1.3-.6V.6ZM.6 0A.6.6 0 1 1-.6 0 .6.6 0 1 1 .6 0Z',
  egg: 'M0-1C.6-1 .85-.1.85.3A.85.75 0 0 1-.85.3C-.85-.1-.6-1 0-1Z',
}
let full: SeasonId | undefined // it falls once every time the app opens, then the heap just lies there

/** Snow (or leaves, petals, confetti) falls over the page, piles up on the bar at the bottom, and stops. Taps go through it. */
export default function Pile({ id }: { id: SeasonId }) {
  const front = useRef<HTMLCanvasElement>(null), back = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const air = front.current!, lies = back.current!, s = season(id), snow = s.falls === 'snow', n = snow ? SNOW : REST
    const a = air.getContext('2d'), l = lies.getContext('2d')
    if (!a || !l) return
    const path = snow ? undefined : new Path2D(SHAPE[s.falls]), light = document.documentElement.dataset.theme === 'light', still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0, h = 0, heap = newHeap(1, 1), bits: Bit[] = [], frame = 0, before = 0
    const shape = (g: CanvasRenderingContext2D, b: Bit) => {
      g.fillStyle = b.c
      if (!path) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); return }
      g.save(); g.translate(b.x, b.y); g.rotate(b.turn); g.scale(b.r, b.r); g.fill(path); g.restore()
    }
    const bit = (y: number): Bit => { const r = snow ? 1.5 + Math.random() * 2.6 : 5 + Math.random() * 3; return { x: Math.random() * w, y, r, v: (snow ? 45 : 60) + r * 9 + Math.random() * 25, sway: 8 + Math.random() * 16, phase: Math.random() * 7, turn: Math.random() * 7, spin: Math.random() * 2 - 1, c: snow && light ? '#a9c6ea' : s.fall[Math.floor(Math.random() * s.fall.length)] } }
    /** the heap: snow is one soft shape, other things lie on top of each other */
    const drawSnow = () => {
      l.clearRect(0, 0, w, n.top + 12)
      const y = (i: number) => n.top + 12 - heap.cols[i]
      l.beginPath(); l.moveTo(0, n.top + 20); l.lineTo(0, y(0))
      for (let i = 1; i < heap.cols.length; i++) l.quadraticCurveTo((i - 1) * STEP, y(i - 1), (i - 0.5) * STEP, (y(i - 1) + y(i)) / 2)
      l.lineTo(w, n.top + 20); l.closePath()
      const g = l.createLinearGradient(0, 0, 0, n.top + 12); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfe0f5')
      l.fillStyle = g; l.fill(); l.strokeStyle = '#a9c3e4'; l.lineWidth = 0.8; l.stroke()
    }
    const rest = (x: number, b: Bit) => shape(l, { ...b, x, y: Math.max(b.r, n.top + 12 - heightAt(heap, x) + b.r * 0.3) })
    const all = () => { if (snow) { fill(heap); drawSnow() } else for (let i = 0; i < n.all; i++) { const b = bit(0); rest(land(heap, b.x, 1 / n.all), b) } }
    const size = () => {
      const box = air.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1)
      if (box.width === w && Math.abs(box.height - h) < 120) return // the address bar of the browser comes and goes
      const was = w ? fullness(heap) : 0
      w = box.width; h = box.height; heap = newHeap(w, h < 400 ? 14 : n.top) // held sideways there is little room
      air.width = w * dpr; air.height = h * dpr; a.setTransform(dpr, 0, 0, dpr, 0, 0)
      lies.width = w * dpr; lies.height = (n.top + 12) * dpr; l.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (still || full === id || was > 0.9) { all(); full = id }
    }
    const draw = (t: number) => {
      frame = 0
      if (document.hidden) return
      const dt = Math.min(0.06, (t - before) / 1000)
      if (dt < 0.03) { frame = requestAnimationFrame(draw); return } // 30 pictures a second is plenty, and easy on the battery
      before = t
      const done = fullness(heap) >= 0.97
      a.clearRect(0, 0, w, h)
      let landed = false
      bits = bits.filter((b) => {
        b.y += b.v * dt; b.phase += dt * 1.5; b.x += Math.cos(b.phase) * b.sway * dt; b.turn += b.spin * dt
        if (b.y >= h - heightAt(heap, b.x)) { if (!done) { const x = land(heap, b.x, 1 / n.all); if (!snow) rest(x, b); landed = true } return false }
        shape(a, b); return true
      })
      if (landed && snow) drawSnow()
      // one at a time, so it starts gently
      if (!done && bits.length < n.air && Math.random() < 0.6) bits.push(bit(-10))
      if (done && !bits.length) { full = id; a.clearRect(0, 0, w, h); return }
      frame = requestAnimationFrame(draw)
    }
    const go = () => { if (!frame && !document.hidden && !still && full !== id) { before = performance.now(); frame = requestAnimationFrame(draw) } }
    size(); go()
    const see = new ResizeObserver(() => { size(); go() })
    see.observe(air)
    document.addEventListener('visibilitychange', go)
    return () => { cancelAnimationFrame(frame); see.disconnect(); document.removeEventListener('visibilitychange', go) }
  }, [id])
  const place = 'fixed inset-x-0 bottom-[calc(var(--tab-h)+env(safe-area-inset-bottom))] w-full'
  return <div data-pile><canvas ref={front} className={`${place} z-10 h-[calc(100%-var(--tab-h)-env(safe-area-inset-bottom))]`} /><canvas ref={back} className={`${place} z-10`} style={{ height: (season(id).falls === 'snow' ? SNOW : REST).top + 12 }} /></div>
}
