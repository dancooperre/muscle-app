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
  silver: { label: 'Silver', color: { dark: '#dfe5ec', light: '#3c4654' }, ink: { dark: '#0c0f13', light: '#ffffff' } },
} satisfies Record<string, { label: string; color: Pair; ink: Pair }>
export type AccentId = keyof typeof ACCENTS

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
export const canHide = (id: PartId): boolean => !('keep' in PLAN_PARTS[id])

export interface Look { accent?: AccentId; font?: FontId; size?: SizeId; order?: PartId[]; hidden?: PartId[]; /** false = no holiday looks (lib/festive.ts) */ festive?: boolean }

/** Every part once. A part that is new in the app shows up after the part it normally follows. */
export function planOrder(look: Look): PartId[] {
  const out = [...new Set(look.order ?? [])].filter((id) => id in PLAN_PARTS)
  if (!out.length) return PARTS
  PARTS.forEach((id, i) => { if (!out.includes(id)) out.splice(i ? out.indexOf(PARTS[i - 1]) + 1 : 0, 0, id) })
  return out
}
export const shownParts = (look: Look): PartId[] => planOrder(look).filter((id) => !(canHide(id) && look.hidden?.includes(id)))
export function movePart(look: Look, id: PartId, by: -1 | 1): PartId[] {
  const o = [...planOrder(look)], i = o.indexOf(id), j = i + by
  if (j < 0 || j >= o.length) return o
  ;[o[i], o[j]] = [o[j], o[i]]
  return o
}
export const isDefaultLook = (l: Look): boolean => (l.accent ?? 'lime') === 'lime' && (l.font ?? 'inter') === 'inter' && (l.size ?? 'normal') === 'normal' && !l.hidden?.length && planOrder(l).join() === PARTS.join()

export function cleanLook(v: unknown): Look {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {}
  const r = v as Record<string, unknown>, parts = (x: unknown) => (Array.isArray(x) ? [...new Set(x)].filter((id): id is PartId => typeof id === 'string' && PARTS.includes(id as PartId)) : [])
  const order = parts(r.order), hidden = parts(r.hidden).filter(canHide), has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(o, k)
  return { ...(has(ACCENTS, r.accent) ? { accent: r.accent } : {}), ...(has(FONTS, r.font) ? { font: r.font } : {}), ...(has(SIZES, r.size) ? { size: r.size } : {}), ...(order.length ? { order } : {}), ...(hidden.length ? { hidden } : {}), ...(r.festive === false ? { festive: false } : {}) }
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
  const c = festive?.[theme]
  for (const k of ['bg', 'deep', 'surface', 'surface2', 'line', 'text', 'muted', 'hero'] as const) put(`--color-${k}`, c?.[k])
  put('--color-danger', c && DANGER[theme])
  put('--color-accent', own?.color[theme] ?? c?.accent); put('--color-accent-ink', own?.ink[theme] ?? c?.ink)
  if (c) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.bg)
  put('--font-sans', font && FONTS[font].stack)
  put('--zoom', look.size && look.size !== 'normal' ? String(SIZES[look.size].zoom) : undefined)
  if (font) void loadFont(font)
}
