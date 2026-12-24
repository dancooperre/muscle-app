/** Words and numbers the way people say them. Nothing is imported here, so every file can use it. */
const FRACTIONS: [number, string][] = [[0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.375, '⅜'], [0.5, '½'], [0.625, '⅝'], [2 / 3, '⅔'], [0.75, '¾'], [0.875, '⅞']]
export function qtyText(n: number): string {
  const whole = Math.floor(n + 0.02), rest = n - whole
  if (rest < 0.03) return String(whole)
  const f = FRACTIONS.find(([v]) => Math.abs(v - rest) < 0.03)
  return f ? `${whole || ''}${f[1]}` : String(Math.round(n * 10) / 10)
}
export const SIZES = /^(?:small|medium|large)$/
export const single = (w: string): string => (/halves$/.test(w) ? w.replace(/halves$/, 'half') : /patties$/.test(w) ? w.replace(/ies$/, 'y') : /(?:ch|x)es$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w)
export const plural = (w: string): string => (SIZES.test(w) ? w : /half$/.test(w) ? w.replace(/half$/, 'halves') : /[^aeiou]y$/.test(w) ? w.replace(/y$/, 'ies') : /(?:s|ch|x)$/.test(w) ? `${w}es` : `${w}s`)

/** The same line without calories and grams, for people under 18 and everyone who hides numbers. */
export const inWords = (t: string): string => t
  .replace(/\+[\d,]+ kcal and \+\d+ g protein/g, 'a little more food')
  .replace(/\+[\d,]+ kcal a day/g, 'A little more food every day')
  .replace(/[\d,]+ (more|fewer) calories a day/g, (_, x: string) => `A little ${x === 'more' ? 'more' : 'less'} food every day`)
