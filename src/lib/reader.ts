import type { Read } from './ocr'
import type { Ask, Tell } from './reader.worker'

/**
 * Reads the words on a photo, on the phone itself, with two small open networks (PP-OCRv6, made small by tools/slim-reader.py).
 * The photo is never saved or sent. The files come from our own site the first time, about 9 MB, and are kept after that.
 */
const MOST = 2000
let worker: Worker | undefined
export function closeReader(): void { worker?.terminate(); worker = undefined }

export async function readPhoto(img: ImageBitmap, onPart: (part: number) => void): Promise<Read> {
  const k = Math.min(1, MOST / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingQuality = 'high'
  x.drawImage(img, 0, 0, c.width, c.height)
  const pic = x.getImageData(0, 0, c.width, c.height), w = (worker ??= new Worker(new URL('./reader.worker.ts', import.meta.url), { type: 'module' }))
  const ask: Ask = { base: new URL(`${import.meta.env.BASE_URL}reader/`, document.baseURI).href, pic }
  return new Promise((done, fail) => {
    const stop = (m: string) => { closeReader(); fail(new Error(m)) }
    w.onerror = (e) => stop(e.message || 'worker')
    w.onmessage = (e: MessageEvent<Tell>) => {
      const t = e.data
      if ('part' in t) onPart(t.part)
      else if ('error' in t) stop(t.error)
      else done({ text: t.lines.map((l) => l.map((p) => p.text).join(' ')).join('\n'), words: t.lines.flat().flatMap((p) => p.text.split(/\s+/).map((text) => ({ text, height: p.height, sure: p.sure }))), spots: t.lines.flat().map((p) => ({ text: p.text, x: p.x, y: p.y, w: p.w, h: p.height })) })
    }
    w.postMessage(ask, [pic.data.buffer])
  })
}
