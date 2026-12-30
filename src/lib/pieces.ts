import type { Food } from '../data/foods'
import type { LibShake, Meal } from '../data/library'
import { together } from './addons'
import { CALLED, PIECES } from '../data/pieces'
import type { FoodDay, FoodEntry, FoodState } from './food'
import { readNumber } from './measure'
import { plural, qtyText, single } from './plain'

/**
 * How much of a snack or a dessert someone ate, in pieces they can picture: half a brownie, 2 cookies, a quarter of a bowl.
 * What we do not know the size of is a serving, never a guess.
 */
export interface Piece { /** what one is called */ one: string; /** grams in one */ grams: number }
const SIZE = /^(?:small|medium|large)$/
export function foodPiece(f: Pick<Food, 'name' | 'portion' | 'grams' | 'cat'>): Piece {
  const m = /^((?:\d+(?:\.\d+)?)?(?:\s*\d+\/\d+)?)\s+(.+)$/.exec(f.portion.trim()), n = m ? readNumber(m[1]) : undefined, all = { one: 'serving', grams: f.grams }
  if (!m || !n || !(f.grams > 0)) return all
  const word = single(m[2].replace(/ dry$/, '')), noun = single(f.name.replace(/,.*$/, '').toLowerCase())
  if (CALLED[f.name]) return { one: CALLED[f.name], grams: word === 'pack' ? f.grams : f.grams / n }
  if (/^(?:g|ml|fl oz|inch)$/.test(word)) return all
  if (word === 'oz') return n === 1 && f.cat === 'snack' ? { one: 'handful', grams: f.grams } : n === 1 && f.cat === 'sweet' ? { one: 'piece', grams: f.grams } : all
  if (SIZE.test(word)) return { one: `${word} ${noun}`, grams: f.grams / n }
  // half an avocado is how it is listed, and a whole one is what people picture
  if (word === 'half') return n === 1 ? { one: noun, grams: f.grams * 2 } : { one: 'piece', grams: f.grams / n }
  return { one: word, grams: f.grams / n }
}
/** One piece of a recipe, and how many are in a serving and in the whole recipe. */
export function dishPiece(d: Meal | LibShake): { one: string; per: number; makes: number } {
  const [one, per] = PIECES[d.id] ?? [('mins' in d ? 'serving' : 'glass'), 1]
  return { one, per, makes: per * ('mins' in d ? d.serves : 1) }
}

const a = (one: string) => `${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}`
/** "half a brownie", "1 brownie", "2½ cookies". */
export function piecesText(n: number, one: string): string {
  if (n < 0.97) return Math.abs(n - 0.5) < 0.03 ? `half ${a(one)}` : Math.abs(n - 0.25) < 0.03 ? `a quarter of ${a(one)}` : `${qtyText(n)} of ${a(one)}`
  return `${qtyText(n)} ${n > 1.02 ? plural(one) : one}`
}
/** One more or one less. Below one it goes to a half and a quarter, and then there is nothing left. */
export function stepPiece(n: number, up: boolean): number {
  if (up) return n < 0.45 ? 0.5 : n < 0.97 ? 1 : Math.min(99, n + 1)
  return n > 1.97 ? n - 1 : n > 1.02 ? 1 : n > 0.52 ? 0.5 : n > 0.27 ? 0.25 : 0
}
const label = (of: string, n: number, one: string) => `${of.slice(0, 50)}, ${piecesText(n, one)}`.slice(0, 80)
/** The name on the list of the day. One whole one of something needs no amount. */
export const pieceName = (of: string, n: number, one: string, per = 1): string => (per === 1 && n === 1 ? of.slice(0, 80) : label(of, n, one))

// ---- changing what is on the day ----------------------------------------------------------------
export const pieceOf = (x: FoodEntry): NonNullable<FoodEntry['piece']> => x.piece ?? { of: x.name, one: 'serving', n: 1, kcal: x.base?.kcal ?? x.kcal, protein: x.base?.protein ?? x.protein }
/** They logged too much or too little: a new number of pieces, and everything it counts for follows. None left takes it off the day. */
export function changePieces(f: FoodState, date: string, id: string, n: number): FoodState {
  const d: FoodDay | undefined = f.days[date]
  if (!d) return f
  const log = d.log.flatMap((was) => {
    if (was.id !== id) return [was]
    if (!(n > 0)) return []
    // what was on it stays as they said it, only the food itself changes
    const { adds, base, own, ...bare } = was, x: FoodEntry = base ? { ...bare, ...base } : bare
    const p = pieceOf(x), k = n / p.n, powder = x.powder ? (x.powder === true ? 1 : x.powder) * k : 0
    const now: FoodEntry = { ...x, piece: { ...p, n }, name: x.grams && x.name === p.of ? x.name : pieceName(p.of, n, p.one), kcal: Math.round(p.kcal * n), protein: Math.round(p.protein * n),
      ...(x.fiber !== undefined ? { fiber: x.fiber * k } : {}), ...(x.produce !== undefined ? { produce: x.produce * k } : {}), ...(x.grams ? { grams: Math.round(x.grams * k * 10) / 10 } : {}), ...(powder ? { powder: powder === 1 ? true as const : powder } : {}) }
    return [base ? together({ ...now, adds, base: { kcal: now.kcal, protein: now.protein, fiber: now.fiber ?? 0, produce: now.produce ?? 0 }, ...(own ? { own } : {}) }) : now]
  })
  return { ...f, days: { ...f.days, [date]: { ...d, log } } }
}
