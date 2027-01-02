import type { Profile } from './types'

/**
 * How someone eats: everything, fish but no meat, vegetarian or vegan. Words in a food say if it fits.
 * Nothing is swapped to make a food fit: what does not fit is left out, and something real takes its place.
 * It hooks into `safeFor` in allergens.ts, so shakes, meals, snacks and tips all follow it.
 */
export type Eats = 'all' | 'fish' | 'vegetarian' | 'vegan'
export const EATS: { value: Eats; label: string; hint: string }[] = [
  { value: 'all', label: 'I eat everything', hint: 'Meat, fish, eggs and dairy' },
  { value: 'fish', label: 'Fish, but no meat', hint: 'Pescatarian' },
  { value: 'vegetarian', label: 'Vegetarian', hint: 'No meat and no fish' },
  { value: 'vegan', label: 'Vegan', hint: 'No meat, fish, eggs, dairy or honey' },
]
export type Eater = Partial<Pick<Profile, 'eats'>>
type Part = 'meat' | 'fish' | 'egg' | 'dairy' | 'honey'
const NOT: Record<Eats, readonly Part[]> = { all: [], fish: ['meat'], vegetarian: ['meat', 'fish'], vegan: ['meat', 'fish', 'egg', 'dairy', 'honey'] }
const SAID: Record<Part, string> = { meat: 'meat', fish: 'fish or shellfish', egg: 'eggs', dairy: 'dairy', honey: 'honey' }

/** Plants whose names sound like something else. They are taken out first. */
const PLANTS = /\b(?:vegan|plant[ -]based|meatless|dairy[ -]free|egg[ -]free)(?: [a-z]+){1,2}|\b(?:peanut|almond|cashew|hazelnut|walnut|nut|seed|sun ?flower(?: seed)?|pumpkin seed|apple|cocoa|shea|soy) butter\b|\b(?:soy|soya|oat|almond|cashew|hazelnut|rice|hemp|pea|coconut|plant)[ -]?(?:milk|yogh?urt|cream|creamer|drink|cheese|protein(?: powder)?|whip)\b|\bcoconut (?:milk|cream|yogh?urt)\b|\bbutter ?(?:beans?|lettuce|nut)\w*(?: squash)?\b|\begg ?plants?\b|\bcream of (?:wheat|rice|tartar)\b|\boyster mushrooms?\b|\bcrab ?apples?\b|\bbeef ?steak tomato\w*|\bhoney ?(?:dew|crisp)\w*(?: melon)?|\bvegetable (?:broth|stock|bouillon)\b|\b(?:hamburger|burger|hot ?dog) buns?\b|\bplant protein shakes?\b|\bcream(?:y|ed|sicle)\b/g
const HAS: Record<Part, RegExp> = {
  meat: /\b(?:meats?|beef|steaks?|sirloin|brisket|veal|bison|venison|lamb|mutton|goat(?! cheese)|pork|bacon|hams?|prosciutto|chorizo|sausages?|salami|pepperoni|bratwurst|hot ?dogs?|frankfurters?|corn ?dogs?|deli|cold cuts?|jerky|chicken|turkey|duck|poultry|(?<!(?:veggie|vegetable|bean|lentil|chickpea|tofu|tempeh|mushroom|falafel) )(?:ham|cheese)?burgers?|meat ?balls?|meat ?loaf|nuggets?|livers?|ribs?|gravy|lard|tallow|gelatine?|gummy|gummies|marshmallows?|collagen|bone broth|broth|stock|bouillon|bolognese|gyro|taco salad|refried beans|chili with beans|vegetable soup, chunky|minestrone|stuffing|breakfast sandwich|pot ?pie|philly)\b|^(?:egg roll|lo mein|fried rice|ramen noodles|pho)$/,
  fish: /\b(?:fish|sea ?food(?! seasoning)|salmon|tunas?|cod|tilapia|sardines?|anchov(?:y|ies)|trout|halibut|mackerel|herring|pollock|haddock|catfish|sea ?bass|snapper|mahi|swordfish|flounder|surimi|sushi|caviar|shell ?fish|shrimps?|prawns?|crabs?|lobsters?|cray ?fish|crawfish|scampi|clams?|mussels?|oysters?|scallops?|squid|calamari|octopus|worcestershire|kimchi|curry paste|caesar)\b/,
  egg: /\b(?:eggs?|omelet(?:te)?s?|frittatas?|meringues?|quiche|shakshuka|mayo|mayonnaise|aioli|tartar sauce|ranch|caesar|thousand island|egg noodles?|pan ?cakes?|waffles?|(?<!rice )cakes?|cookies?|brownies?|muffins?(?<!english muffins?)|croissants?|pies?|donuts?|doughnuts?|pastr(?:y|ies)|cinnamon rolls?|scones?|french toast|corn ?bread|biscuits?|veggie burgers?|(?:potato|macaroni|pasta) salad|coleslaw(?! mix)|custard|gnocchi)\b/,
  dairy: /\b(?:milk|milk ?shakes?|dairy|lactose|whey|casein|(?:[a-z]*)cheese\w*|cheddar|mozzarella|parmesan|ricotta|feta|halloumi|paneer|queso|cotija|gouda|brie|provolone|swiss|mascarpone|yogh?urts?|tzatziki|raita|kefir|skyr|quark|lassi|cream\w*|butter\w*|ghee|half and half|custard|pudding|caramel|sherbet|gelato|latte|cappuccino|mocha, bottled|hot chocolate|milk chocolate|candy bars?|nachos|pesto|naan|ranch|caesar|pizza|lasagn[ae]|quesadillas?|alfredo|ravioli|tortellini|burritos?|mac and|pan ?cakes?|waffles?|(?<!rice )cakes?|cookies?|brownies?|muffins?(?<!english muffins?)|croissants?|donuts?|doughnuts?|biscuits?|scones?|french toast|corn ?bread|cinnamon rolls?|fig bars?|cereal bars?|mashed potatoes|stuffing|peanut butter crackers|chocolate bar|breakfast sandwich|nutella|hazelnut spread|(?:nutrition|protein|meal replacement) (?:shakes?|bars?)|protein (?:powder|drink))\b/,
  honey: /\bhoney\b|\bgranola\b|\bgraham crackers\b|\bmuesli\b/,
}
/** The names our recipe files and labels use. */
const TAGS: Record<string, Part> = { dairy: 'dairy', milk: 'dairy', egg: 'egg', eggs: 'egg', fish: 'fish', shellfish: 'fish', mollusk: 'fish', crustaceans: 'fish', molluscs: 'fish', meat: 'meat', honey: 'honey' }
const PARTS = Object.keys(HAS) as Part[]
const cache = new Map<string, readonly Part[]>()
/** What animals gave to this food, read from its name or its ingredients. */
export function animalIn(text: string): readonly Part[] {
  let out = cache.get(text)
  if (!out) {
    const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(PLANTS, ' ~ ')
    out = PARTS.filter((x) => HAS[x].test(t))
    if (cache.size > 4000) cache.clear()
    cache.set(text, out)
  }
  return out
}
/** Why this is not for them, in words. Empty when it fits. */
export function dietBlocks(text: string, p: Eater, tags: readonly string[] = []): string[] {
  const not = NOT[p.eats ?? 'all']
  if (!not.length) return []
  const has = new Set<Part>([...animalIn(text), ...tags.flatMap((t) => TAGS[t.replace(/^\w\w:/, '')] ?? [])])
  return not.filter((x) => has.has(x)).map((x) => SAID[x])
}
export const hasDiet = (p: Eater): boolean => NOT[p.eats ?? 'all'].length > 0
export const isVegan = (p: Eater): boolean => p.eats === 'vegan'
export const eatsNoMeat = (p: Eater): boolean => p.eats === 'vegetarian' || p.eats === 'vegan'
/** "meat, eggs and dairy": what we leave out for them. */
export const dietText = (p: Eater): string => { const l = NOT[p.eats ?? 'all'].map((x) => SAID[x]); return l.length < 2 ? l[0] ?? '' : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` }
export const DIET_NAME: Record<Exclude<Eats, 'all'>, string> = { fish: 'pescatarian', vegetarian: 'vegetarian', vegan: 'vegan' }
