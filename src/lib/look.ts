import { STEP } from './simple'
import type { Theme } from './theme'

// "Make it yours": the accent colour, the letters, the size of everything, and what is on the Plan tab.
// A new colour, font or size is one line here. look.test.ts checks that every colour can be read in both themes.

type Pair = Record<Theme, string>
/** Every colour of the app at once. `deep` is where the background goes to at the bottom, `hero` the corner of a big card. */
export interface Colors { bg: string; deep: string; surface: string; surface2: string; line: string; text: string; muted: string; accent: string; ink: string; hero: string }
/** `ink` is the text on top of the colour. The first one is the default. */
export const ACCENTS = {
  lime: { label: 'Lime', color: { dark: '#b6f23c', light: '#416600' }, ink: { dark: '#0b1002', light: '#ffffff' } },
  blue: { label: 'Blue', color: { dark: '#6cb8ff', light: '#0b57b0' }, ink: { dark: '#03101f', light: '#ffffff' } },
  teal: { label: 'Teal', color: { dark: '#3fe0c5', light: '#00655a' }, ink: { dark: '#02130f', light: '#ffffff' } },
  purple: { label: 'Purple', color: { dark: '#c3a1ff', light: '#6532c4' }, ink: { dark: '#12062a', light: '#ffffff' } },
  pink: { label: 'Pink', color: { dark: '#ff8fc8', light: '#a8186c' }, ink: { dark: '#230213', light: '#ffffff' } },
  orange: { label: 'Orange', color: { dark: '#ffa04d', light: '#944100' }, ink: { dark: '#1f0d00', light: '#ffffff' } },
  gold: { label: 'Gold', color: { dark: '#ffd34d', light: '#735400' }, ink: { dark: '#1a1300', light: '#ffffff' } },
  green: { label: 'Green', color: { dark: '#4fe08a', light: '#0a6b36' }, ink: { dark: '#03140a', light: '#ffffff' } },
  red: { label: 'Red', color: { dark: '#ff9f9f', light: '#b01e1e' }, ink: { dark: '#260404', light: '#ffffff' } },
  silver: { label: 'Silver', color: { dark: '#dfe5ec', light: '#3c4654' }, ink: { dark: '#0c0f13', light: '#ffffff' } },
} satisfies Record<string, { label: string; color: Pair; ink: Pair }>
export type AccentId = keyof typeof ACCENTS

// ---- the colour of the whole app, and of the words in it (Dan, December 24, 2026) ----
/** The colours of the words: `muted` is worked out from it, see `styleColors`. */
export const TEXTS = {
  plain: { label: 'Black and white', dark: '#f4f4f5', light: '#111113' },
  cream: { label: 'Cream', dark: '#fff0d6', light: '#35250f' },
  ice: { label: 'Ice', dark: '#dff1ff', light: '#0c2340' },
  sky: { label: 'Sky', dark: '#b3dbff', light: '#0b3a75' },
  mint: { label: 'Mint', dark: '#ccffe2', light: '#08361f' },
  lilac: { label: 'Lilac', dark: '#e6d8ff', light: '#33145f' },
  rose: { label: 'Rose', dark: '#ffd9e7', light: '#561031' },
  peach: { label: 'Peach', dark: '#ffdcc2', light: '#572409' },
  gold: { label: 'Gold', dark: '#ffe595', light: '#4d3700' },
  silver: { label: 'Silver', dark: '#d9dee6', light: '#2b323d' },
} satisfies Record<string, { label: string } & Pair>
export type TextId = keyof typeof TEXTS

type Base = Pick<Colors, 'bg' | 'surface' | 'surface2' | 'line'>
const B = (list: string): Base => { const [bg, surface, surface2, line] = list.split(' '); return { bg, surface, surface2, line } }
/** The app in one colour: the background, the cards and the lines. `accent` is the button colour that comes with it, `texts` the words that suit it, the first one by itself. */
export const STYLES = {
  black: { label: 'Default', accent: 'lime', texts: ['plain', 'cream', 'ice', 'mint', 'silver', 'gold'], base: { dark: B('#08080a #121215 #1a1a1f #2a2a31'), light: B('#f6f6f3 #ffffff #ecece7 #d9d9d1') } },
  blue: { label: 'Blue', accent: 'blue', texts: ['ice', 'plain', 'sky', 'cream', 'silver', 'gold'], base: { dark: B('#081a38 #0e2549 #17325d #2c4d80'), light: B('#dbeafc #ffffff #e6eff9 #bdd3ec') } },
  teal: { label: 'Teal', accent: 'teal', texts: ['mint', 'plain', 'ice', 'cream', 'gold'], base: { dark: B('#04292a #0a3637 #134546 #24605f'), light: B('#d6f3ef #ffffff #e3f3f1 #b6ddd8') } },
  green: { label: 'Green', accent: 'green', texts: ['mint', 'plain', 'cream', 'gold', 'silver'], base: { dark: B('#08251a #0e3325 #164231 #285b45'), light: B('#dcf3e2 #ffffff #e6f3ea #bedfca') } },
  purple: { label: 'Purple', accent: 'purple', texts: ['lilac', 'plain', 'rose', 'ice', 'gold'], base: { dark: B('#1c1238 #281b4c #35265f #4d3b80'), light: B('#ebe2fd #ffffff #f0eafa #d3c5ef') } },
  pink: { label: 'Pink', accent: 'pink', texts: ['rose', 'plain', 'cream', 'lilac', 'peach'], base: { dark: B('#33091f #430f2b #551839 #752c52'), light: B('#ffe1ec #ffffff #fbeaf1 #f0c5d6') } },
  red: { label: 'Red', accent: 'red', texts: ['peach', 'plain', 'cream', 'rose', 'gold'], base: { dark: B('#350a0e #461117 #571a21 #782f37'), light: B('#ffe3e0 #ffffff #faebe9 #efc8c4') } },
  orange: { label: 'Orange', accent: 'orange', texts: ['peach', 'plain', 'cream', 'gold'], base: { dark: B('#331604 #432008 #542c11 #744120'), light: B('#ffe7d1 #ffffff #faeee2 #efd0b3') } },
  gold: { label: 'Gold', accent: 'gold', texts: ['gold', 'plain', 'cream', 'silver'], base: { dark: B('#2b2004 #392c0a #493a13 #655223'), light: B('#fdf0c8 #ffffff #f8f1dc #e8d9a6') } },
  brown: { label: 'Coffee', light: 'Cream', accent: 'orange', texts: ['cream', 'plain', 'peach', 'gold'], base: { dark: B('#231812 #30231b #3e2f26 #594639'), light: B('#f3e9dc #fffdf9 #ede3d5 #d9c9b4') } },
  gray: { label: 'Gray', accent: 'silver', texts: ['silver', 'plain', 'ice', 'cream', 'mint'], base: { dark: B('#1b1e23 #262a30 #31363e #474e58'), light: B('#e6e9ed #ffffff #edeff2 #cbd0d8') } },
} satisfies Record<string, { label: string; /** what it is called in the light theme, when that is another word */ light?: string; accent: AccentId; texts: TextId[]; base: Record<Theme, Base> }>
export type StyleId = keyof typeof STYLES
export const styleName = (id: StyleId, t: Theme): string => { const s: { label: string; light?: string } = STYLES[id]; return (t === 'light' && s.light) || s.label }
export const textsOf = (id: StyleId): readonly TextId[] => STYLES[id].texts
/** The colour of the words now: what they picked, when it suits the colour of the app. */
export const textOf = (l: Look): TextId => { const all = textsOf(l.style ?? 'black'); return l.text && all.includes(l.text) ? l.text : all[0] }
const blend = (a: string, b: string, part: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * part + parseInt(b.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, '0')).join('')
/** All colours of their own style. Undefined while everything is as it comes. */
export function styleColors(l: Look, t: Theme): (Base & Pick<Colors, 'text' | 'muted'>) | undefined {
  const text = textOf(l), id = l.style ?? 'black'
  if (id === 'black' && text === 'plain') return undefined
  const base = STYLES[id].base[t]
  return { ...base, text: TEXTS[text][t], muted: blend(TEXTS[text][t], base.surface, t === 'dark' ? 0.77 : 0.8) }
}

const SYSTEM = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
export const FONTS = {
  inter: { label: 'Standard', note: 'Clean and simple', stack: `"Inter Variable", ${SYSTEM}` },
  phone: { label: "My phone's font", note: 'Same letters as your phone', stack: SYSTEM },
  round: { label: 'Rounded', note: 'Soft and friendly', stack: `"Nunito Variable", ${SYSTEM}` },
  sport: { label: 'Sporty', note: 'Strong and wide', stack: `"Archivo Variable", ${SYSTEM}` },
  clear: { label: 'Easy to read', note: 'Letters that are hard to mix up', stack: `"Atkinson Hyperlegible Next Variable", ${SYSTEM}` },
} satisfies Record<string, { label: string; note: string; stack: string }>
export type FontId = keyof typeof FONTS

/** On top of the phone's own text size setting. */
export const SIZES = { small: { label: 'Small', zoom: 0.92 }, normal: { label: 'Normal', zoom: 1 }, large: { label: 'Large', zoom: 1.12 }, xl: { label: 'Very large', zoom: 1.25 } }
export type SizeId = keyof typeof SIZES

/** The parts of the Plan tab in their normal order. `keep`: can move, but not be hidden. */
export const PLAN_PARTS = {
  tracker: { label: 'Tracker', note: 'Rings, next badge, weigh in' },
  today: { label: "Today's workout", note: 'What to train, with the start button', keep: true },
  day: { label: 'Your day', note: 'How far today is, and what to eat next' },
  targets: { label: 'How much to eat', note: 'Your goal for the day and why' },
  list: { label: "Today's list", note: 'Meals, shake and workout to tick off' },
  log: { label: 'How are you today?', note: 'Sleep, sore, spent, or log a workout' },
  goal: { label: 'Your goal', note: 'What your plan aims for' },
  week: { label: 'Your week', note: 'All 7 days', keep: true },
  mine: { label: 'Change my plan', note: 'All plans, your sport, or your own' },
} satisfies Record<string, { label: string; note: string; keep?: boolean }>
export type PartId = keyof typeof PLAN_PARTS
const PARTS = Object.keys(PLAN_PARTS) as PartId[]
/** The simple Plan (lib/simple.ts) has these. The others moved into "Your day" and the settings, and their place is kept. */
export const ON_PLAN: readonly PartId[] = STEP.plan ? ['tracker', 'today', 'list', 'log', 'week'] : PARTS
export const canHide = (id: PartId): boolean => !('keep' in PLAN_PARTS[id])

export interface Look { /** the colour of the whole app */ style?: StyleId; /** and of the words */ text?: TextId; accent?: AccentId; font?: FontId; size?: SizeId; order?: PartId[]; hidden?: PartId[]; /** false = no holiday looks (lib/festive.ts) */ festive?: boolean }

/** Every part once. A part that is new in the app shows up after the part it normally follows. */
export function planOrder(look: Look): PartId[] {
  const out = [...new Set(look.order ?? [])].filter((id) => id in PLAN_PARTS)
  if (!out.length) return PARTS
  PARTS.forEach((id, i) => { if (!out.includes(id)) out.splice(i ? out.indexOf(PARTS[i - 1]) + 1 : 0, 0, id) })
  return out
}
export const shownParts = (look: Look): PartId[] => planOrder(look).filter((id) => ON_PLAN.includes(id) && !(canHide(id) && look.hidden?.includes(id)))
export function movePart(look: Look, id: PartId, by: -1 | 1): PartId[] {
  const o = [...planOrder(look)], i = o.indexOf(id)
  let j = i + by
  while (o[j] && !ON_PLAN.includes(o[j])) j += by
  if (j < 0 || j >= o.length) return o
  ;[o[i], o[j]] = [o[j], o[i]]
  return o
}
export const isDefaultLook = (l: Look): boolean => !styleColors(l, 'dark') && (l.accent ?? 'lime') === 'lime' && (l.font ?? 'inter') === 'inter' && (l.size ?? 'normal') === 'normal' && !l.hidden?.length && planOrder(l).join() === PARTS.join()

export function cleanLook(v: unknown): Look {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
  const r = v as Record<string, unknown>, parts = (x: unknown) => (Array.isArray(x) ? [...new Set(x)].filter((id): id is PartId => typeof id === 'string' && PARTS.includes(id as PartId)) : [])
  const order = parts(r.order), hidden = parts(r.hidden).filter(canHide), has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(o, k)
  return { ...(has(STYLES, r.style) && r.style !== 'black' ? { style: r.style } : {}), ...(has(TEXTS, r.text) ? { text: r.text } : {}), ...(has(ACCENTS, r.accent) ? { accent: r.accent } : {}), ...(has(FONTS, r.font) ? { font: r.font } : {}), ...(has(SIZES, r.size) ? { size: r.size } : {}), ...(order.length ? { order } : {}), ...(hidden.length ? { hidden } : {}), ...(r.festive === false ? { festive: false } : {}) }
}

/** The files of the extra fonts. They ship with the app, and a phone only opens the one that was picked. */
const FILES: Partial<Record<FontId, () => Promise<{ default: string }>>> = {
  round: () => import('@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2?url'),
  sport: () => import('@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2?url'),
  clear: () => import('@fontsource-variable/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2?url'),
}
const loaded = new Set<FontId>()
export async function loadFont(id: FontId): Promise<void> {
  const file = FILES[id]
  if (!file || loaded.has(id) || typeof FontFace === 'undefined') return
  loaded.add(id)
  try {
    const face = new FontFace(FONTS[id].stack.split('"')[1], `url(${(await file()).default})`, { weight: '200 900', display: 'swap' })
    document.fonts.add(face)
    await face.load()
  } catch { loaded.delete(id) /* no internet yet: the phone's own font is used */ }
}

/** Red for warnings, on a background with a colour of its own. */
export const DANGER: Pair = { dark: '#ff9f9f', light: '#b01e1e' }

/** Put the look on the page. The theme picks which of the two colours is used. */
export function applyLook(look: Look, theme: Theme, festive?: Record<Theme, Colors>): void {
  if (typeof document === 'undefined') return
  const css = document.documentElement.style, own = look.accent && look.accent !== 'lime' ? ACCENTS[look.accent] : undefined, font = look.font && look.font !== 'inter' ? look.font : undefined
  const put = (k: string, v?: string) => (v ? css.setProperty(k, v) : css.removeProperty(k))
  // Default follows the holidays, any other colour of the app they picked stays
  const mine = styleColors(look, theme), c: Partial<Colors> | undefined = look.style && look.style !== 'black' ? mine : festive?.[theme] ?? mine
  for (const k of ['bg', 'deep', 'surface', 'surface2', 'line', 'text', 'muted', 'hero'] as const) put(`--color-${k}`, c?.[k])
  put('--color-danger', c && DANGER[theme])
  put('--color-accent', own?.color[theme] ?? c?.accent); put('--color-accent-ink', own?.ink[theme] ?? c?.ink)
  if (c?.bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.bg)
  put('--font-sans', font && FONTS[font].stack)
  put('--zoom', look.size && look.size !== 'normal' ? String(SIZES[look.size].zoom) : undefined)
  if (font) void loadFont(font)
}
