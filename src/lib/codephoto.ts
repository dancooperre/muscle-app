import { codeInLink, readCode } from './barcode'
import { library, ownReader, type Seen } from './scanner'

type Pic = { width: number; height: number }
/** One look at the photo: a part of it, how much bigger or smaller, and turned by how much. */
export interface Look { x: number; y: number; w: number; h: number; scale: number; turn: number }
/**
 * A photo is one chance, where the camera has many. So we look again in other ways until a barcode is found: the whole photo
 * smaller, then parts of it up close for a barcode that is small on the photo, then turned, for a pack that was held crooked.
 */
export function looks({ width: w, height: h }: Pic): Look[] {
  const long = Math.max(w, h), whole = (px: number, turn = 0): Look => ({ x: 0, y: 0, w, h, scale: Math.min(1.6, px / long), turn })
  const near = [0.25, 0, 0.5].flatMap((y) => [0.25, 0, 0.5].map((x): Look => ({ x: w * x, y: h * y, w: w / 2, h: h / 2, scale: Math.min(3, 1400 / (long / 2)), turn: 0 })))
  return [whole(2000), whole(1400), whole(Math.min(long, 4000)), whole(800), ...near, ...[15, -15, 30, -30, 45].map((d) => whole(Math.min(long, 1400), (d * Math.PI) / 180))]
}
/** The first real product number, also from a QR code that has one. Any other QR code or a number that does not add up is passed over, also when it comes first. */
export const productCode = (seen: Seen[]): string | undefined => { for (const s of seen) { const c = s.format === 'qr_code' ? codeInLink(s.text) : readCode(s.text); if (c) return c } return undefined }

function draw(img: ImageBitmap, l: Look): HTMLCanvasElement {
  const c = document.createElement('canvas'), w = l.w * l.scale, h = l.h * l.scale, a = Math.abs(Math.cos(l.turn)), b = Math.abs(Math.sin(l.turn))
  c.width = Math.max(1, Math.round(w * a + h * b)); c.height = Math.max(1, Math.round(w * b + h * a))
  const x = c.getContext('2d')!
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height) // see-through parts of a picture count as white
  x.translate(c.width / 2, c.height / 2); x.rotate(l.turn)
  x.drawImage(img, l.x, l.y, l.w, l.h, -w / 2, -h / 2, w, h)
  return c
}
/** The barcode on a photo. The phone's own reader gets the first look, and our library does the rest. */
export async function codeOnPhoto(img: ImageBitmap): Promise<string | undefined> {
  const list = looks(img)
  try { const own = await ownReader(), c = own && productCode(await own(draw(img, list[0]))); if (c) return c } catch { /* use the library */ }
  try {
    const read = await library()
    for (const l of list) { const c = productCode(await read(draw(img, l))); if (c) return c }
  } catch { /* the library could not be loaded */ }
  return undefined
}
