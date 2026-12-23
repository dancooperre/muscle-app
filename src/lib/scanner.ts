/** Reads barcodes from the camera. The pictures stay in memory and are never saved or sent. */
export const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code'] as const
export interface Seen { text: string; format: string }
export interface Reader { read: (v: HTMLVideoElement | ImageBitmapSource) => Promise<Seen | undefined> }
interface Detector { detect: (v: ImageBitmapSource) => Promise<{ rawValue: string; format: string }[]> }
type DetectorClass = { new (o: { formats: string[] }): Detector; getSupportedFormats: () => Promise<string[]> }

/** The phone's own reader when it has one, otherwise a library that is only downloaded now. */
export async function openReader(): Promise<Reader> {
  const own = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector
  let d: Detector | undefined
  try {
    if (own) { const can = await own.getSupportedFormats(); if (FORMATS.every((f) => can.includes(f))) d = new own({ formats: [...FORMATS] }) }
  } catch { /* use the library */ }
  d ??= await (await import('./zxing')).makeDetector([...FORMATS])
  const reader = d
  return { read: async (v) => { const x = (await reader.detect(v))[0]; return x && { text: x.rawValue, format: x.format } } }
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
