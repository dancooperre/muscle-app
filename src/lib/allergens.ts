import { dietBlocks, hasDiet, isVegan } from './diet'
import { isStopped } from './rules'
import type { Profile } from './types'

// Food allergies. Every food, ingredient, recipe and shake goes through `blockedBy` before the app suggests it.
// The rules read the words of a food and lean to the safe side: "may have" counts as "has". They never replace a label.
// Sources: the 9 major allergens (FDA), the 14 that must be labelled in the UK and EU (Food Standards Agency),
// and which foods set each other off (Warren et al. 2024, PMC11250430).

/** What people can tick. `has` is said after "May have". */
export const ALLERGENS = {
  milk: { label: 'Milk', hint: 'Cheese, yogurt, butter, whey', has: 'milk' },
  egg: { label: 'Eggs', hint: 'Also in mayonnaise and egg noodles', has: 'eggs' },
  peanut: { label: 'Peanuts', hint: 'Peanut butter, satay', has: 'peanuts' },
  treenut: { label: 'Tree nuts', hint: 'Almonds, walnuts, cashews, pesto', has: 'tree nuts' },
  wheat: { label: 'Wheat', hint: 'Bread, pasta, soy sauce', has: 'wheat' },
  gluten: { label: 'Gluten (celiac)', hint: 'Wheat, rye, barley and normal oats', has: 'gluten' },
  soy: { label: 'Soy', hint: 'Tofu, soy sauce, edamame', has: 'soy' },
  fish: { label: 'Fish', hint: 'Salmon, tuna, fish sauce', has: 'fish' },
  shellfish: { label: 'Shellfish', hint: 'Shrimp, crab, lobster', has: 'shellfish' },
  mollusk: { label: 'Mollusks', hint: 'Mussels, clams, squid, oyster sauce', has: 'mollusks' },
  sesame: { label: 'Sesame', hint: 'Tahini, hummus, many buns', has: 'sesame' },
  mustard: { label: 'Mustard', hint: 'Also in dressings and spice mixes', has: 'mustard' },
  celery: { label: 'Celery', hint: 'Also in broth and spice mixes', has: 'celery' },
  lupin: { label: 'Lupin', hint: 'In some flours and gluten-free pasta', has: 'lupin' },
  sulphite: { label: 'Sulfites', hint: 'Dried fruit, wine, vinegar', has: 'sulfites' },
} satisfies Record<string, { label: string; hint: string; has: string }>
export type AllergenId = keyof typeof ALLERGENS
export const ALLERGEN_IDS = Object.keys(ALLERGENS) as AllergenId[]

export type Allergic = Partial<Pick<Profile, 'allergies' | 'allergyOther' | 'eats'>>

type Rule = [RegExp, AllergenId[]]
const W: AllergenId[] = ['wheat', 'gluten'], ASIAN: AllergenId[] = ['soy', 'wheat', 'gluten']
/** Read from top to bottom. What a rule matched is taken out, so "peanut butter" is not also butter. */
const RULES: Rule[] = [
  // names that sound like something they are not
  [/\b(?:rice|hemp|pea) (?:milk|drink)\b|\bcoconut (?:milk|cream|water|yogh?urt|oil|flakes?|flour)\b|\bcream of (?:rice|tartar)\b|\b(?:cocoa|shea|apple|sun ?flower(?: seed)?|seed|pumpkin seed) butter\b|\bbutter ?beans?\b|\bbutter lettuce\b|\bbutternut(?: squash)?\b|\bwater chestnuts?\b|\bnutmeg\b|\begg ?plants?\b|\bbuckwheat\b|\bnutritional yeast\b|\boyster mushrooms?\b|\bcrab ?apples?\b|\b(?:root|ginger) beer\b/g, []],
  [/\bcream of wheat\b/g, W],
  [/\bcorn tortillas?\b|\btortilla chips?\b|\brice (?:noodles?|paper|cakes?|flour|vermicelli)\b|\b(?:chickpea|lentil|bean|corn|rice)(?: or \w+)? (?:pasta|flour)\b|\bcorn ?(?:flour|meal|starch)\b|\bmasarepa\b|\bmasa harina\b|\bpotato (?:starch|flour)\b|\bsweet potato noodles?\b/g, []],
  // plant milks and nut butters
  [/\b(?:peanut|groundnut)s?(?: butter)?\b|\bpeanut\w*/g, ['peanut']],
  [/\b(?:almond|cashew|hazelnut|walnut|macadamia|pistachio)s? (?:milk|butter|yogh?urt|flour|meal|cream|drink)\b/g, ['treenut']],
  [/\bsoy ?a?(?:bean)? ?(?:milk|yogh?urt|cream|cheese|protein|flour|butter|drink)\b/g, ['soy']],
  [/\boat (?:milk|yogh?urt|drink|cream)\b/g, ['gluten']],
  // sauces, pastes and mixes
  [/\btamari\b/g, ['soy']],
  [/\boyster sauce\b/g, ['mollusk', 'shellfish', ...ASIAN]],
  [/\bworcestershire(?: sauce)?\b/g, ['fish', 'soy', 'gluten', 'sulphite']],
  [/\b(?:hoisin|teriyaki|yakisoba|bulgogi|sukiyaki)(?: sauce)?\b|\b(?:orange|general tso|sesame) chicken\b/g, [...ASIAN, 'sesame', 'sulphite']],
  [/\bsoy sauce\b|\bshoyu\b|\bponzu\b|\bgochujang\b|\bmiso\b/g, ASIAN],
  [/\bfish sauce\b/g, ['fish', 'shellfish']],
  [/\bkimchi\b|\bsambal\b|\bcurry paste\b|\blaksa\b/g, ['fish', 'shellfish', 'soy']],
  [/\bseafood seasoning\b|\bold bay\b/g, ['mustard', 'celery']],
  [/\bcurry powder\b|\b(?:cajun|jerk|adobo|taco|sazon|creole|poultry|all.purpose|blackened)\b[\w -]*\bseasoning\b|\bras el hanout\b|\bberbere\b|\bcurry\b|\bmasala\b/g, ['mustard', 'celery']],
  [/\bbarbecue sauce\b|\bbbq(?: sauce)?\b/g, ['mustard', 'fish', 'sulphite', ...ASIAN]],
  [/\bza'?a?tar\b|\btahini\b|\bhummus\b|\bhoummus\b|\bhalva\b|\bdukkah\b|\bfuri?kake\b/g, ['sesame']],
  [/\bdukkah\b|\bpraline\b|\bmarzipan\b|\bnougat\b|\bgranola\b(?! bars?)|\bmuesli\b/g, ['treenut', 'gluten', 'wheat', 'milk']],
  [/\bpesto\b/g, ['milk', 'treenut']],
  [/\bmayo(?:nnaise)?\b|\baioli\b|\btartar sauce\b/g, ['egg', 'mustard']],
  [/\bcaesar(?: dressing)?\b/g, ['milk', 'egg', 'fish', 'mustard']],
  [/\branch(?: dressing)?\b|\bthousand island\b/g, ['milk', 'egg', 'mustard']],
  [/\bdressing\b|\bvinaigrette\b|\bcoleslaw\b(?! mix)/g, ['mustard', 'egg', 'sulphite', 'milk']],
  [/\b(?:broth|stock|bouillon|gravy)\b/g, ['celery', 'gluten', 'wheat', 'milk', 'soy']],
  [/\bchicken noodle soup\b|\bminestrone\b|\bpot ?pie\b/g, ['celery', ...W, 'egg', 'milk', 'soy']],
  [/\bsoups?\b|\bstews?\b(?! meat)/g, ['celery', ...W, 'milk', 'soy']],
  // meat with things added
  [/\bmeat ?balls?\b/g, ['egg', 'milk', ...ASIAN]],
  [/\b(?:beef|turkey|pork|chicken)? ?jerky\b/g, ASIAN],
  [/\bsausages?\b|\bhot ?dogs?\b|\bfrankfurters?\b|\bbratwurst\b|\bchorizo\b|\bsalami\b|\bpepperoni\b|\bcold cuts?\b|\bdeli\b|\bham\b/g, ['milk', 'soy', 'wheat', 'gluten', 'mustard', 'celery', 'sulphite']],
  // whole dishes and baked food
  [/\bcorn dogs?\b/g, ['egg', 'milk', 'mustard', 'celery', 'sulphite', ...ASIAN]],
  [/\b(?:tuna|potato|egg|chicken|macaroni) salad\b/g, ['egg', 'mustard', 'celery', 'milk']],
  [/\btaco salad\b/g, ['milk', ...ASIAN]],
  [/\bbreakfast (?:burritos?|sandwich(?:es)?|wraps?)\b/g, ['egg', 'milk', 'sesame', ...ASIAN]],
  [/\bburritos?\b|\bquesadillas?\b/g, ['milk', ...ASIAN]],
  [/\bcheese ?cakes?\b|\bfig bars?\b/g, ['milk', 'egg', 'treenut', ...ASIAN]],
  [/\bbaked beans\b/g, ['mustard', 'sulphite', 'gluten', 'wheat']],
  [/\benchilada sauce\b/g, W],
  [/\bice cream\b|\bmilk ?shakes?\b|\bgelato\b/g, ['milk', 'egg', 'soy']],
  [/\b(?:nutrition|meal replacement|protein) shakes?\b|\bmocha\b/g, ['milk', 'soy']],
  [/\bnacho cheese\b|\bnachos\b/g, ['milk', 'soy']],
  [/\b(?:cheese|pepperoni|veggie)? ?pizzas?\b|\blasagn[ae]\b|\bravioli\b|\btortellini\b|\bgnocchi\b/g, ['milk', 'egg', 'soy', ...W]],
  [/\b(?:cheese|ham|veggie |breakfast )?burgers?\b|\bhamburgers?\b(?! buns?)/g, ['milk', 'egg', 'sesame', 'mustard', ...ASIAN]],
  [/\bfalafel\b/g, ['sesame', ...W]],
  [/\bbuns?\b|\bbagels?\b/g, ['sesame', 'milk', 'egg', ...ASIAN]],
  [/\b(?:chicken )?nuggets?\b|\bfried chicken\b|\bfish sticks?\b|\btempura\b|\bschnitzel\b/g, ['egg', 'milk', ...W, 'soy']],
  [/\b(?:pan ?cakes?|waffles?|donuts?|doughnuts?|cakes?|cookies?|biscuits?|brownies?|muffins?|croissants?|pies?|pastry|pastries|cinnamon rolls?|scones?|french toast|corn ?bread)\b/g, ['milk', 'egg', ...ASIAN]],
  [/\b(?:egg|spring) rolls?\b|\blo mein\b|\bchow mein\b|\bramen\b|\bfried rice\b|\bstir.?fry sauce\b|\btakeout\b/g, ['egg', 'sesame', 'shellfish', ...ASIAN]],
  [/\b(?:protein|granola|cereal|energy) bars?\b|\btrail mix\b/g, ['peanut', 'treenut', 'milk', 'sesame', ...ASIAN]],
  [/\bchocolate\b|\bnutella\b|\bcandy bars?\b/g, ['milk', 'soy', 'treenut', 'peanut', 'gluten', 'wheat']],
  [/\bcocoa powder\b/g, []],
  // grains
  [/\begg noodles?\b/g, ['egg', ...W]],
  [/\b(?:pasta|tomato|marinara|spaghetti) sauce\b|\bmarinara\b/g, []],
  [/\bnaan\b/g, ['milk', 'egg', ...W]],
  [/\bseitan\b/g, ASIAN],
  [/\bbread ?crumbs?\b|\bpanko\b|\bcroutons?\b|\bstuffing\b/g, ['milk', 'egg', 'sesame', ...ASIAN]],
  [/\b(?:\w+[ -])?bread\b|\btoast\b|\bsourdough\b|\bbaguette\b|\bciabatta\b|\bsandwich(?:es)?\b|\bsubs?\b(?!stitut)/g, ['sesame', 'milk', 'egg', 'mustard', ...ASIAN]],
  [/\bwheat\b|\bflour\b|\bpita\b|\btortillas?\b|\bburritos?\b|\bwraps?\b|\bquesadillas?\b|\bcouscous\b|\bbulgur\b|\bfarro\b|\bspelt\b|\bsemolina\b|\bfreekeh\b|\bpastas?\b|\brotini\b|\bspaghetti\b|\bpenne\b|\bmacaroni\b|\bmac\b|\bfettuccine\b|\borzo\b|\bnoodles?\b|\budon\b|\bsoba\b|\bcrackers?\b|\bpretzels?\b|\bdumplings?\b|\bpierogi\b|\bbran\b|\btabbouleh\b/g, W],
  [/\boats?\b|\boatmeal\b|\bbarley\b|\brye\b|\bmalt(?:ed)?\b|\bbeers?\b|\blager\b|\bstout\b|\bcorn flakes\b|\bcereals?\b(?! bars?)/g, ['gluten']],
  // the foods themselves
  [/\b(?:milk|milkshake|dairy|lactose|whey|casein|cheese\w*|cheddar|mozzarella|parmesan|ricotta|feta|halloumi|paneer|queso|cotija|gouda|brie|provolone|swiss|mascarpone|burrata|yogh?urts?|tzatziki|raita|kefir|skyr|quark|lassi|cream\w*|butter\w*|ghee|half and half|custard|pudding|caramel|sherbet|gelato|latte|cappuccino|margarine|nachos)\b/g, ['milk']],
  [/\beggs?\b|\bomelet(?:te)?s?\b|\bfrittatas?\b|\bmeringues?\b|\bquiche\b|\bshakshuka\b/g, ['egg']],
  [/\bfish\b|\bseafood\b|\bsalmon\b|\btunas?\b|\bcod\b|\btilapia\b|\bsardines?\b|\banchov(?:y|ies)\b|\btrout\b|\bhalibut\b|\bmackerel\b|\bherring\b|\bpollock\b|\bhaddock\b|\bcatfish\b|\bsea ?bass\b|\bsnapper\b|\bmahi\b|\bswordfish\b|\bflounder\b|\bsurimi\b|\bsushi\b|\bcaviar\b|\bcollagen\b/g, ['fish']],
  [/\bshellfish\b|\bseafood\b|\bshrimps?\b|\bprawns?\b|\bcrabs?\b|\blobsters?\b|\bcrayfish\b|\bcrawfish\b|\bkrill\b|\bscampi\b/g, ['shellfish', 'sulphite']],
  [/\bclams?\b|\bmussels?\b|\boysters?\b|\bscallops?\b|\bsquid\b|\bcalamari\b|\boctopus\b|\bsnails?\b|\bmollus[ck]s?\b/g, ['mollusk', 'shellfish']],
  [/\btree ?nuts?\b/g, ['treenut']],
  [/\balmonds?\b|\bcashews?\b|\bwalnuts?\b|\bpecans?\b|\bhazelnuts?\b|\bpistachios?\b|\bmacadamias?(?: nuts?)?\b|\bbrazil nuts?\b|\bpine nuts?\b|\bchestnuts?\b/g, ['treenut']],
  [/\b(?:mixed )?nuts?\b|\bnut (?:butter|spread)\b/g, ['treenut', 'peanut']],
  [/\bsatay\b/g, ['peanut', ...ASIAN]],
  [/\bsoy\w*\b|\btofu\b|\btempeh\b|\bedamame\b|\bnatto\b|\blecithin\b|\btextured vegetable protein\b|\btvp\b/g, ['soy']],
  [/\bsesame\b|\bbenne\b/g, ['sesame']],
  [/\bmustard\b/g, ['mustard']],
  [/\bcelery\b|\bceleriac\b/g, ['celery']],
  [/\blupine?s?\b|\blupini\b/g, ['lupin']],
  [/\bgluten\b/g, ['gluten', 'wheat']],
  [/\bsul(?:ph|f)ites?\b|\bvinegars?\b|\bwines?\b|\braisins?\b|\bprunes\b|\bdried (?:apricots?|fruit|mango|cranberr(?:y|ies))\b|\bmolasses\b|\bpickle[ds]?\b|\bbanana chips\b|\bfruit leather\b|\bgrape juice\b|\bsriracha\b|\bhot sauce\b|\bketchup\b/g, ['sulphite']],
]
/** "gluten-free oats" and "peanut-free": what is left out is not in it. */
const FREE = /\b([\w ]{0,14}?)[ -]free\b(?! range)/g
const cache = new Map<string, readonly AllergenId[]>()
/** What a food has, or may have, read from its name or its ingredient list. */
export function allergensIn(text: string): readonly AllergenId[] {
  const seen = cache.get(text)
  if (seen) return seen
  const out = new Set<AllergenId>()
  let t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\bgluten[ -]free (?:\w+ |old-fashioned )?oat(?:s|meal)?\b/g, ' ').replace(FREE, ' ')
  for (const [re, ids] of RULES) t = t.replace(re, () => { ids.forEach((x) => out.add(x)); return ' ~ ' })
  // coconut flakes and dried spices are often kept with sulfites; whey and most powders carry soy lecithin
  if (/coconut (?:flakes?|, dried)|coconut, dried/i.test(text)) out.add('sulphite')
  if (/whey|casein/i.test(text)) out.add('soy')
  if (/(?<!(?:pea|rice|hemp|vegan|plant|soy) )protein (?:powder|drink)/i.test(text)) { out.add('milk'); out.add('soy') }
  const list = ALLERGEN_IDS.filter((x) => out.has(x))
  if (cache.size > 4000) cache.clear()
  cache.set(text, list)
  return list
}
/** Only what is named outright. For cooking steps, where "tortillas" can be corn and "dressing" is what they just mixed. */
export const namedIn = (text: string): AllergenId[] => { const t = norm(text), s = new Set(PLAIN.flatMap(([re, l]) => (re.test(t) ? l : []))); return ALLERGEN_IDS.filter((x) => s.has(x)) }
/** The names our recipe files and Open Food Facts use. */
const TAGS: Record<string, AllergenId[]> = {
  dairy: ['milk'], milk: ['milk'], egg: ['egg'], eggs: ['egg'], peanut: ['peanut'], peanuts: ['peanut'], treenut: ['treenut'], nuts: ['treenut'], wheat: W, gluten: W, soy: ['soy'], soybeans: ['soy'], fish: ['fish'],
  shellfish: ['shellfish', 'mollusk'], crustaceans: ['shellfish'], molluscs: ['mollusk'], sesame: ['sesame'], 'sesame-seeds': ['sesame'], mustard: ['mustard'], celery: ['celery'], lupin: ['lupin'], 'sulphur-dioxide-and-sulphites': ['sulphite'],
}
export const fromTags = (tags: readonly string[]): AllergenId[] => { const s = new Set(tags.flatMap((t) => (t in ALLERGENS ? [t as AllergenId] : TAGS[t.replace(/^\w\w:/, '')] ?? []))); return ALLERGEN_IDS.filter((x) => s.has(x)) }

// ---- anything they typed themselves ---------------------------------------------------------------------------
const FILLER = /^(?:and|the|all|any|some|raw|fresh|food|foods|fruit|fruits|vegetable|vegetables|allergy|allergies|allergic|intolerance|none|nothing|no|or|with|from|of|to|in|sauce|oil|products?|powder|dried|red|green|white|black|yellow|sweet|seeds?|beans?)$/
/** Words that stand for more foods than they name. */
const GROUPS: [RegExp, string[]][] = [
  [/\bpork\b|\bpig\b/, ['pork', 'bacon', 'ham', 'sausage', 'pepperoni', 'salami', 'chorizo', 'prosciutto', 'hot dog', 'gelatin', 'marshmallow', 'gummy']],
  [/\bbeef\b|\bcow\b/, ['beef', 'steak', 'burger', 'cheeseburger', 'hamburger', 'meatball', 'jerky', 'hot dog', 'liver', 'gelatin']],
  [/\bred meat\b|\balpha.?gal\b|\bmammal/, ['beef', 'steak', 'burger', 'cheeseburger', 'hamburger', 'meatball', 'jerky', 'pork', 'bacon', 'ham', 'sausage', 'pepperoni', 'salami', 'chorizo', 'hot dog', 'lamb', 'venison', 'bison', 'liver', 'gelatin', 'marshmallow', 'gummy']],
  [/\bchicken\b|\bpoultry\b/, ['chicken', 'poultry', 'nugget']], [/\bpoultry\b|\bturkey\b/, ['turkey']],
  [/\bcorn\b|\bmaize\b/, ['corn', 'maize', 'cornstarch', 'cornmeal', 'polenta', 'grits', 'popcorn', 'masarepa', 'masa', 'tortilla', 'nachos', 'baking powder', 'syrup', 'cola', 'soda']],
  [/\btomato/, ['tomato', 'salsa', 'ketchup', 'marinara', 'pizza', 'enchilada', 'lasagna', 'chili with', 'harissa', 'barbecue']],
  [/\blatex\b/, ['banana', 'avocado', 'guacamole', 'kiwi', 'chestnut', 'papaya', 'mango', 'tomato', 'potato', 'bell pepper', 'peach']],
  [/\bavocado/, ['avocado', 'guacamole']], [/\bcoconut/, ['coconut']],
  [/\bcitrus\b/, ['orange', 'lemon', 'lime', 'grapefruit', 'mandarin', 'lemonade', 'citrus']],
  [/\bberr(?:y|ies)\b|\bstrawberr|\bblueberr|\braspberr|\bblackberr/, ['berry', 'berries', 'strawberry', 'strawberries', 'blueberry', 'blueberries', 'raspberry', 'raspberries', 'blackberry', 'blackberries', 'jam']],
  [/\blegumes?\b|\bpulses\b/, ['bean', 'beans', 'lentil', 'chickpea', 'pea', 'peas', 'hummus', 'falafel', 'edamame', 'tofu', 'tempeh', 'soy', 'peanut', 'besan', 'lupin']],
  [/\blentils?\b|\bchick ?peas?\b|\bpeas?\b/, ['lentil', 'chickpea', 'pea', 'peas', 'hummus', 'falafel', 'besan']],
  [/\bgarlic\b|\bonions?\b|\ballium/, ['garlic', 'onion', 'shallot', 'leek', 'chive']],
  [/\bpotato/, ['potato', 'potatoes', 'chips', 'fries']], [/\bpeppers?\b|\bchil[il]\b|\bcapsicum/, ['pepper', 'peppers', 'chili', 'chile', 'jalapeno', 'cayenne', 'paprika', 'salsa', 'hot sauce', 'sriracha', 'harissa', 'chipotle', 'gochugaru', 'gochujang', 'pepperoni']],
  [/\bcaffeine\b|\bcoffee\b/, ['coffee', 'espresso', 'energy drink', 'cola', 'black tea', 'green tea', 'cold brew', 'chocolate', 'cocoa']], [/\bcocoa\b|\bcacao\b|\bchocolate\b/, ['cocoa', 'cacao', 'chocolate', 'brownie']],
  [/\brice\b/, ['rice']], [/\bseeds?\b/, ['seed', 'seeds', 'tahini', 'sesame', 'sunflower', 'pumpkin seeds', 'chia', 'flaxseed', 'hemp', 'hummus', 'za\'atar', 'mustard']], [/\bbeans?\b/, ['bean', 'beans', 'edamame', 'tofu']], [/\bgelatin/, ['gelatin', 'gummy', 'marshmallow']],
  [/\bhoney\b|\bbee\b/, ['honey']], [/\bcinnamon\b/, ['cinnamon', 'spice', 'garam masala']], [/\balcohol\b/, ['wine', 'beer', 'spirits', 'vanilla']],
]
/** Only the plain foods count for typed words. "Ham" should not turn into a mustard allergy. */
const PLAIN: [RegExp, AllergenId[]][] = [
  [/(?<!(?:coconut|soy|oat|almond|rice|peanut|almond|seed|sunflower|nut|apple|cocoa) )\b(?:milk|dairy|lactose|cheese|butter|cream|yogh?urt|whey|casein)\b/, ['milk']], [/\beggs?\b/, ['egg']], [/\bpeanuts?\b|\bgroundnuts?\b/, ['peanut']],
  [/\b(?:tree ?nuts?|almonds?|cashews?|walnuts?|pecans?|hazelnuts?|pistachios?|macadamias?|brazil nuts?|pine nuts?)\b/, ['treenut']], [/(?<!tree ?|brazil |pine |coco ?|pea ?)\bnuts?\b/, ['treenut', 'peanut']], [/\bwheat\b/, W], [/\bgluten\b|\bceliac\b|\bcoeliac\b/, W],
  [/\b(?:soy\w*|tofu|edamame)\b/, ['soy']], [/\b(?:fish|salmon|tuna|cod|tilapia|sardines?|anchov(?:y|ies)|trout)\b/, ['fish']], [/\b(?:shellfish|shrimps?|prawns?|crabs?|lobsters?|crustaceans?)\b/, ['shellfish']],
  [/\bshellfish\b|\b(?:mollus[ck]s?|clams?|mussels?|oysters?|scallops?|squid|calamari|octopus)\b/, ['mollusk']], [/\bsea ?food\b/, ['fish', 'shellfish', 'mollusk']], [/\bsesame\b|\btahini\b/, ['sesame']], [/\bmustard\b/, ['mustard']], [/\bceler(?:y|iac)\b/, ['celery']], [/\blupine?\b/, ['lupin']], [/\bsul(?:ph|f)ites?\b/, ['sulphite']],
]
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const stem = (w: string) => (w.length > 3 ? w.replace(/(?:ies|y)$/, 'i').replace(/(?:oes|es|s|o|e)$/, '') : w)
const toks = (s: string) => norm(s).split(/[^a-z0-9']+/).filter(Boolean).map(stem)
interface Typed { text: string; ids: AllergenId[]; words: string[][] }
const typedCache = new Map<string, Typed[]>()
export function readTyped(other: string | undefined): Typed[] {
  if (!other?.trim()) return []
  const hit = typedCache.get(other)
  if (hit) return hit
  const out = other.split(/[,;\n/]|\band\b|&|\+/i).map((x) => x.trim()).filter((x) => x.length > 1 && !FILLER.test(norm(x))).map((text) => {
    const t = norm(text), ids = [...new Set(PLAIN.flatMap(([re, l]) => (re.test(t) ? l : [])))], groups = GROUPS.flatMap(([re, l]) => (re.test(t) ? l : []))
    const own = t.split(/[^a-z0-9']+/).filter((w) => w.length > 2 && !FILLER.test(w))
    // each word on its own when no group knows it, so "kiwi fruit" also finds "kiwi"
    return { text, ids, words: [...groups, ...own, t].map(toks).filter((w) => w.length) }
  })
  if (typedCache.size > 200) typedCache.clear()
  typedCache.set(other, out)
  return out
}
const hasWords = (list: string[], want: string[]) => list.some((_, i) => want.every((w, k) => list[i + k] === w))

export const hasAllergy = (p: Allergic): boolean => !!p.allergies?.length || readTyped(p.allergyOther).length > 0
/** Every allergen this person avoids. Wheat and gluten are one family: celiac people skip wheat too. */
export function avoids(p: Allergic): AllergenId[] {
  const s = new Set<AllergenId>([...(p.allergies ?? []), ...readTyped(p.allergyOther).flatMap((t) => t.ids)])
  if (s.has('gluten')) s.add('wheat')
  return ALLERGEN_IDS.filter((x) => s.has(x))
}
/** Why someone can not have this, in words for after "May have". An empty list means nothing was found. `tags` is what a recipe or label says. */
export function blockedBy(text: string, p: Allergic, tags: readonly string[] = []): string[] {
  if (!hasAllergy(p)) return []
  const mine = avoids(p), found = new Set([...allergensIn(text), ...fromTags(tags)])
  const out = mine.filter((x) => found.has(x)).map((x) => ALLERGENS[x].has as string)
  const list = toks(text)
  for (const t of readTyped(p.allergyOther)) if (t.words.some((w) => hasWords(list, w)) && !out.includes(t.text.toLowerCase()) && !t.ids.some((x) => out.includes(ALLERGENS[x].has))) out.push(t.text.toLowerCase())
  return [...new Set(out)]
}
/** Fine to suggest: no allergy, and it fits how they eat. */
export const safeFor = (text: string, p: Allergic, tags?: readonly string[]): boolean => !isStopped(text) && blockedBy(text, p, tags).length === 0 && dietBlocks(text, p, tags).length === 0
/** An allergy or a way of eating that leaves foods out. */
export const picky = (p: Allergic): boolean => hasAllergy(p) || hasDiet(p)
/** No milk in anything, whichever answer said so. */
export const noMilk = (p: Allergic & { dairyFree?: boolean }): boolean => !!p.dairyFree || isVegan(p) || !!p.allergies?.includes('milk')
/** Tips without the ones that name something they can not have. */
export const safeLines = (lines: readonly string[], p: Allergic): string[] => lines.filter((x) => safeFor(x, p))
export const listed = (xs: readonly string[]): string => (xs.length < 2 ? xs[0] ?? '' : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
/** "peanuts, tree nuts and kiwi": what we leave out for them. */
export function avoidText(p: Allergic): string {
  const ids = avoids(p).filter((x) => !(x === 'wheat' && avoids(p).includes('gluten') && !p.allergies?.includes('wheat')))
  return listed([...ids.map((x) => ALLERGENS[x].has as string), ...readTyped(p.allergyOther).filter((t) => !t.ids.length).map((t) => t.text.toLowerCase())])
}
/** Foods that often set off the same allergy. Only for them to ask their doctor about. */
const TOGETHER: Partial<Record<AllergenId, string>> = {
  peanut: 'Some people with a peanut allergy also react to tree nuts or lupin.', treenut: 'Cashew and pistachio go together, and so do walnut and pecan.', milk: 'Goat and sheep milk set off a cow milk allergy most of the time.',
  fish: 'About half of the people who react to one fish react to another.', shellfish: 'Shrimp, crab and lobster often go together, and some people react to mussels or squid too.', wheat: 'Some people with a wheat allergy also react to barley or rye.', gluten: 'Oats are only safe when the pack says gluten-free.',
}
export const togetherNotes = (p: Allergic): string[] => avoids(p).flatMap((x) => (TOGETHER[x] && !(x === 'wheat' && avoids(p).includes('gluten')) ? [TOGETHER[x]!] : []))
export const cleanAllergies = (v: unknown): AllergenId[] | undefined => (Array.isArray(v) ? ALLERGEN_IDS.filter((x) => v.includes(x)) : undefined)
