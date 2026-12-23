/** Reads barcodes from the camera. The pictures stay in memory and are never saved or sent. */
export const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code'] as const
export interface Seen { text: string; format: string }
export interface Reader { read: (v: HTMLVideoElement | ImageBitmapSource) => Promise<Seen | undefined> }
interface Detector { detect: (v: ImageBitmapSource) => Promise<{ rawValue: string; format: string }[]> }
type DetectorClass = { new (o: { formats: string[] }): Detector; getSupportedFormats: () => Promise<string[]> }

type All = (v: HTMLVideoElement | ImageBitmapSource) => Promise<Seen[]>
const all = (d: Detector): All => async (v) => (await d.detect(v)).map((x) => ({ text: x.rawValue, format: x.format }))
/** The phone's own reader, when it has one that knows every kind we need. */
export async function ownReader(): Promise<All | undefined> {
  const own = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector
  try {
    if (own) { const can = await own.getSupportedFormats(); if (FORMATS.every((f) => can.includes(f))) return all(new own({ formats: [...FORMATS] })) }
  } catch { /* use the library */ }
  return undefined
}
/** Our own reader, only downloaded when it is needed. */
let lib: Promise<All> | undefined
export const library = (): Promise<All> => (lib ??= import('./zxing').then((m) => m.makeDetector([...FORMATS])).then((d) => all(d as Detector)).catch((e: unknown) => { lib = undefined; throw e }))

/** A barcode before a QR code, because many packs have both. */
const best = (l: Seen[]): Seen | undefined => l.find((x) => x.format !== 'qr_code') ?? l[0]
/** After this many looks without a result the phone's own reader takes turns with ours. */
const PATIENCE = 15
/** For the camera. */
export async function openReader(): Promise<Reader> {
  const own = await ownReader()
  if (!own) { const read = await library(); return { read: async (v) => best(await read(v)) } }
  let looks = 0, broken = false
  return {
    read: async (v) => {
      looks++
      if (!broken && (looks <= PATIENCE || looks % 2)) try { return best(await own(v)) } catch { broken = true }
      return best(await (await library())(v))
    },
  }
}

export type CameraError = 'denied' | 'none' | 'failed'
export async function openCamera(v: HTMLVideoElement, facing: 'environment' | 'user' = 'environment'): Promise<MediaStream | CameraError> {
  if (!navigator.mediaDevices?.getUserMedia) return 'none'
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } } })
    v.srcObject = s
    await v.play()
    return s
  } catch (e) {
    const n = e instanceof DOMException ? e.name : ''
    return n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'none' : 'failed'
  }
}
export const closeCamera = (s: MediaStream | undefined) => s?.getTracks().forEach((t) => t.stop())
