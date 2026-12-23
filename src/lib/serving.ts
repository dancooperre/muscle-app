import type { Food } from '../data/foods'

/**
 * Grams in one serving, only when a label said so: a scanned product, or numbers from a picture or typed from the label.
 * Undefined for our own food list, and for a label that only has numbers for 100 g.
 */
export const servingOf = (f: Partial<Pick<Food, 'id' | 'code' | 'off' | 'fixed'>> & Pick<Food, 'portion' | 'grams'>): number | undefined =>
  (f.code || f.off || f.fixed || /^m[0-9a-z]{7,}$/.test(f.id ?? '')) && f.grams > 0 && !/^100 (?:g|ml)$|^1 (?:glass|portion)$/.test(f.portion) ? f.grams : undefined
