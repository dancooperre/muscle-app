import { isFull, isLabel, readLabel, together, type Label } from './labelread'
import type { Read } from './ocr'
import type { Spot } from './scaleread'

/** The words and the numbers on a photo of a pack. Phones that can not run the good reader get the older, slower one. */
export async function readPack(img: ImageBitmap, tell: (part: number) => void): Promise<{ first: Read; label: Label }> {
  try {
    const first = await (await import('./reader')).readPhoto(img, tell)
    return { first, label: readLabel(first.text) }
  } catch {
    const m = await import('./ocr'), pic = m.toGrey(img), first = await m.readWords(pic, tell), reads = [readLabel(first.text)]
    // the numbers matter, so a label is read again in other ways until it adds up
    if (!isFull(reads[0]) && (isLabel(reads[0]) || /calor|nutri|serving|energy|protein|hydrate|\bper\s?100/i.test(first.text))) {
      const ink = m.toInk(pic)
      for (const block of [true, false]) if (!isFull(together(reads))) reads.push(readLabel((await m.readWords(ink, tell, block)).text))
    }
    return { first, label: together(reads) }
  }
}
/** The words on a screenshot with their places, for the numbers of a scale. */
export async function readSpots(img: ImageBitmap, tell: (part: number) => void): Promise<Spot[]> {
  try { return (await (await import('./reader')).readPhoto(img, tell)).spots }
  catch { const m = await import('./ocr'); return (await m.readWords(m.toGrey(img), tell)).spots }
}
