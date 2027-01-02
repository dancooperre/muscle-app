/// <reference lib="webworker" />
import * as ort from 'onnxruntime-web/wasm'
import engine from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { along, findBoxes, inLines, letters, runs, type Box, type Piece } from './textfind'

/** Reads a photo away from the screen, so the app keeps moving. Everything stays on the phone. */
export interface Ask { base: string; pic: ImageData }
export type Tell = { part: number } | { error: string } | { lines: { text: string; height: number; sure: number; /** the middle and the width, with the page the right way up */ x: number; y: number; w: number }[][] }

const HIGH = 48 // the second network reads strips of this height
const FIND = 1280 // the longest side the first network looks at: more is slower, and too much for older phones
const WIDE = 1600
let ready: Promise<{ find: ort.InferenceSession; read: ort.InferenceSession; chars: string[] }> | undefined
async function open(base: string) {
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmPaths = { wasm: new URL(engine, self.location.href).href }
  const get = async (f: string) => { const r = await fetch(`${base}${f}`); if (!r.ok) throw new Error(f); return r }
  const [a, b, c] = await Promise.all([get('find.onnx').then((r) => r.arrayBuffer()), get('read.onnx').then((r) => r.arrayBuffer()), get('letters.json').then((r) => r.json() as Promise<string[]>)])
  const o: ort.InferenceSession.SessionOptions = { executionProviders: ['wasm'], graphOptimizationLevel: 'all', enableCpuMemArena: false }
  return { find: await ort.InferenceSession.create(new Uint8Array(a), o), read: await ort.InferenceSession.create(new Uint8Array(b), o), chars: c }
}

/** A straight strip of the photo. `at` gives the place on the photo for a dot of the strip, and big steps take the average. */
function cut(pic: ImageData, w: number, h: number, step: number, at: (x: number, y: number) => [number, number]): Float32Array {
  const { data, width, height } = pic, out = new Float32Array(3 * w * h), n = Math.max(1, Math.min(4, Math.round(step)))
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const [px, py] = at(x + (i + 0.5) / n, y + (j + 0.5) / n), fx = Math.max(0, Math.min(width - 1, px - 0.5)), fy = Math.max(0, Math.min(height - 1, py - 0.5))
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(width - 1, x0 + 1), y1 = Math.min(height - 1, y0 + 1), u = fx - x0, v = fy - y0
      const p = (y0 * width + x0) * 4, q = (y0 * width + x1) * 4, s = (y1 * width + x0) * 4, t = (y1 * width + x1) * 4, a = (1 - u) * (1 - v), c = u * (1 - v), d = (1 - u) * v, e = u * v
      r += data[p] * a + data[q] * c + data[s] * d + data[t] * e; g += data[p + 1] * a + data[q + 1] * c + data[s + 1] * d + data[t + 1] * e; b += data[p + 2] * a + data[q + 2] * c + data[s + 2] * d + data[t + 2] * e
    }
    // the networks learned from pictures with blue first
    const k = y * w + x, f = n * n * 127.5
    out[k] = b / f - 1; out[w * h + k] = g / f - 1; out[2 * w * h + k] = r / f - 1
  }
  return out
}

async function run(s: ort.InferenceSession, data: Float32Array, w: number, h: number) {
  const x = new ort.Tensor('float32', data, [1, 3, h, w]), out = (await s.run({ [s.inputNames[0]]: x }))[s.outputNames[0]]
  const r = { data: Float32Array.from(out.data as Float32Array), dims: [...out.dims] }
  x.dispose(); out.dispose()
  return r
}

async function readPhoto({ base, pic }: Ask, tell: (part: number) => void) {
  const m = await (ready ??= open(base))
  tell(0.1)
  const k = Math.min(FIND / Math.max(pic.width, pic.height), Math.max(1, 736 / Math.min(pic.width, pic.height)))
  const w = Math.max(32, Math.round((pic.width * k) / 32) * 32), h = Math.max(32, Math.round((pic.height * k) / 32) * 32), sx = pic.width / w, sy = pic.height / h
  const map = await run(m.find, cut(pic, w, h, Math.max(sx, sy), (x, y) => [x * sx, y * sy]), w, h)
  tell(0.4)
  // found on the small copy, cut out of the big one
  const s = Math.sqrt(sx * sy), boxes = findBoxes(map.data, w, h).map((b) => ({ ...b, x: (b.x + 0.5) * sx, y: (b.y + 0.5) * sy, hw: b.hw * s, hh: b.hh * s }))
  let page = runs(boxes)
  const strip = async (b: Box) => {
    const z = (2 * b.hh) / HIGH, wide = Math.max(8, Math.min(WIDE, Math.round((2 * b.hw) / z))), zx = (2 * b.hw) / wide, c = Math.cos(b.a), q = Math.sin(b.a)
    const r = await run(m.read, cut(pic, wide, HIGH, z, (x, y) => { const u = x * zx - b.hw, v = y * z - b.hh; return [b.x + u * c - v * q, b.y + u * q + v * c] }), wide, HIGH)
    return letters(r.data, r.dims[1], r.dims[2], m.chars)
  }
  // upside down? The longest lines are read both ways, and the surer one wins
  const long = [...boxes].sort((a, b) => b.hw / b.hh - a.hw / a.hh).slice(0, 3)
  let up = 0, down = 0
  for (const b of long) { up += (await strip(along(b, page))).sure; down += (await strip(along(b, page + Math.PI))).sure }
  if (down > up + 0.1 * long.length) page += Math.PI
  const pieces: Piece[] = []
  for (const [i, b] of boxes.entries()) {
    const box = along(b, page), r = await strip(box)
    if (r.sure >= 0.5 && r.text.trim()) pieces.push({ box, text: r.text.trim(), sure: r.sure })
    if (i % 4 === 0) tell(0.45 + (0.55 * i) / boxes.length)
  }
  const c = Math.cos(page), q = Math.sin(page)
  return inLines(pieces, page).map((l) => l.map(({ text, box: b, sure }) => ({ text, height: Math.round(b.hh * 2), sure: Math.round(sure * 100), x: b.x * c + b.y * q, y: b.y * c - b.x * q, w: b.hw * 2 })))
}

const say = (t: Tell) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(t)
self.onmessage = async (e: MessageEvent<Ask>) => {
  try { say({ lines: await readPhoto(e.data, (part) => say({ part })) }) } catch (x) { ready = undefined; say({ error: String(x) }) }
}
