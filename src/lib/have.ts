/** What they have at home, for "Make a meal from what I have" (src/lib/makemeal.ts). Small, because every page reads the saved data.
 *  `grams` is the most there is of it, left out when there is plenty. `name` is what they typed, when our list has another name
 *  for it or does not know it, and `of` is the food of our list it is counted like. Their name is never changed. */
export interface Have { id: string; grams?: number; name?: string; of?: string }
export const MAX_HAVE = 60
export const cleanHave = (v: unknown): Have[] | undefined => {
  if (!Array.isArray(v)) return undefined
  const out = new Map<string, Have>(), text = (x: unknown): x is string => typeof x === 'string' && !!x && x.length <= 80
  for (const x of v as Partial<Record<keyof Have, unknown>>[]) {
    if (!x || !text(x.id)) continue
    out.set(x.id, { id: x.id, ...(typeof x.grams === 'number' && x.grams > 0 && x.grams <= 10000 ? { grams: x.grams } : {}), ...(text(x.name) ? { name: x.name } : {}), ...(text(x.of) ? { of: x.of } : {}) })
  }
  return out.size ? [...out.values()].slice(0, MAX_HAVE) : undefined
}
