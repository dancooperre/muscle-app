import type { Worker } from 'tesseract.js'
import type { Seen } from './labelread'
import type { Seen as Code } from './scanner'

/** Reads the words on a photo, on the phone itself. The photo is never saved or sent. The reader (about 7 MB) comes from our own site the first time. */
const at = (p: string) => new URL(`${import.meta.env.BASE_URL}ocr/${p}`, document.baseURI).href
let worker: Promise<Worker> | undefined, tell: ((part: number) => void) | undefined
async function open(): Promise<Worker> {
  const { createWorker } = await import('tesseract.js')
  return createWorker('eng', 1, { workerPath: at('worker.min.js'), corePath: at('').replace(/\/$/, ''), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, gzip: true, logger: (m) => { if (m.status === 'recognizing text') tell?.(m.progress) } })
}
export async function closeOcr(): Promise<void> { const w = worker; worker = undefined; tell = undefined; await w?.then((x) => x.terminate()).catch(() => undefined) }

/** A smaller, grey, high-contrast copy. Big phone photos are slow to read and no better. */
export function toGrey(img: ImageBitmap, most = 2000): HTMLCanvasElement {
  const k = Math.min(1.6, most / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(img, 0, 0, c.width, c.height)
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, seen = new Uint32Array(256)
  for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 77 + p[i + 1] * 150 + p[i + 2] * 29) >> 8; p[i] = g; seen[g]++ }
  const cut = (p.length / 4) * 0.01
  let lo = 0, hi = 255
  for (let n = 0; lo < 254 && (n += seen[lo]) < cut; lo++);
  for (let n = 0; hi > lo + 1 && (n += seen[hi]) < cut; hi--);
  for (let i = 0; i < p.length; i += 4) { const g = Math.max(0, Math.min(255, ((p[i] - lo) * 255) / (hi - lo))); p[i] = p[i + 1] = p[i + 2] = g }
  x.putImageData(d, 0, 0)
  return c
}
/** Black on white with even light, and without the lines of a table, which the reader takes for letters. */
export function toInk(grey: HTMLCanvasElement): HTMLCanvasElement {
  const w = grey.width, h = grey.height, c = document.createElement('canvas')
  c.width = w; c.height = h
  const x = c.getContext('2d')!, d = grey.getContext('2d')!.getImageData(0, 0, w, h), p = d.data
  // darker than the average around it, worked out with running sums
  const sum = new Float64Array((w + 1) * (h + 1)), r = Math.max(12, Math.round(Math.max(w, h) / 50)), ink = new Uint8Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0, row = 0; i < w; i++) { row += p[(j * w + i) * 4]; sum[(j + 1) * (w + 1) + i + 1] = sum[j * (w + 1) + i + 1] + row }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = Math.max(0, i - r), b = Math.min(w, i + r + 1), e = Math.max(0, j - r), f = Math.min(h, j + r + 1)
    const mean = (sum[f * (w + 1) + b] - sum[e * (w + 1) + b] - sum[f * (w + 1) + a] + sum[e * (w + 1) + a]) / ((b - a) * (f - e))
    ink[j * w + i] = p[(j * w + i) * 4] < mean * 0.85 - 4 ? 1 : 0
  }
  // a long run of ink that is thin the other way is a line, not a letter
  const out = ink.slice(), long = Math.max(45, Math.round(Math.max(w, h) / 32)), thin = Math.max(4, Math.round(Math.max(w, h) / 220))
  const sweep = (n: number, m: number, at: (a: number, b: number) => number) => {
    for (let b = 0; b < m; b++) for (let a = 0; a < n; a++) {
      if (!ink[at(a, b)]) continue
      let z = a
      while (z < n && ink[at(z, b)]) z++
      if (z - a >= long) for (let k = a; k < z; k++) {
        let t = 1
        for (let y = b - 1; y >= 0 && t <= thin && ink[at(k, y)]; y--) t++
        for (let y = b + 1; y < m && t <= thin && ink[at(k, y)]; y++) t++
        if (t <= thin) out[at(k, b)] = 0
      }
      a = z
    }
  }
  sweep(w, h, (a, b) => b * w + a); sweep(h, w, (a, b) => a * w + b)
  for (let k = 0; k < out.length; k++) p[k * 4] = p[k * 4 + 1] = p[k * 4 + 2] = out[k] ? 0 : 255
  x.putImageData(d, 0, 0)
  return c
}
export interface Read { text: string; words: Seen[] }
export async function readWords(pic: HTMLCanvasElement, onPart: (part: number) => void, block = false): Promise<Read> {
  tell = onPart
  worker ??= open()
  let w: Worker
  try { w = await worker } catch (e) { worker = undefined; throw e }
  await w.setParameters({ tessedit_pageseg_mode: (block ? '6' : '3') as never })
  const { data } = await w.recognize(pic, { rotateAuto: !block }, { text: true, blocks: true })
  const words = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((q) => q.lines.flatMap((l) => l.words.map((x) => ({ text: x.text, height: x.bbox.y1 - x.bbox.y0, sure: x.confidence })))))
  return { text: data.text, words }
}
/** A barcode somewhere on the same photo. */
export async function codeOn(pic: ImageBitmapSource): Promise<Code | undefined> {
  try { const { openReader } = await import('./scanner'); return await (await openReader()).read(pic) } catch { return undefined }
}
