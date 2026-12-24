import type { StickerId } from '../components/Sticker'

/** The holidays the app knows. `off`: a day off unless they change it. The year only matters for days that move. */
const nth = (y: number, month: number, weekday: number, n: number): Date => { const first = new Date(y, month, 1).getDay(); return new Date(y, month, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7) }
const lastMonday = (y: number, month: number): Date => { const end = new Date(y, month + 1, 0); return new Date(y, month, end.getDate() - ((end.getDay() + 6) % 7)) }
/** Western Easter Sunday (the Gregorian computus). */
export function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(y, month - 1, day)
}

export interface Holiday { name: string; /** the hello on the day, with their name after it */ greet: string; sticker: StickerId; off?: boolean; when: (year: number) => Date }
export const HOLIDAYS = {
  newyear: { name: "New Year's Day", greet: 'Happy New Year', sticker: 'party', off: true, when: (y) => new Date(y, 0, 1) },
  valentine: { name: "Valentine's Day", greet: "Happy Valentine's Day", sticker: 'heart', when: (y) => new Date(y, 1, 14) },
  patrick: { name: "St. Patrick's Day", greet: "Happy St. Patrick's Day", sticker: 'clover', when: (y) => new Date(y, 2, 17) },
  easter: { name: 'Easter Sunday', greet: 'Happy Easter', sticker: 'bunny', off: true, when: easter },
  mothers: { name: "Mother's Day", greet: "Happy Mother's Day", sticker: 'flower', when: (y) => nth(y, 4, 0, 2) },
  memorial: { name: 'Memorial Day', greet: 'Today is Memorial Day', sticker: 'star', when: (y) => lastMonday(y, 4) },
  juneteenth: { name: 'Juneteenth', greet: 'Happy Juneteenth', sticker: 'star', when: (y) => new Date(y, 5, 19) },
  fathers: { name: "Father's Day", greet: "Happy Father's Day", sticker: 'dumbbell', when: (y) => nth(y, 5, 0, 3) },
  july4: { name: 'Fourth of July', greet: 'Happy Fourth of July', sticker: 'firework', off: true, when: (y) => new Date(y, 6, 4) },
  labor: { name: 'Labor Day', greet: 'Happy Labor Day', sticker: 'dumbbell', when: (y) => nth(y, 8, 1, 1) },
  halloween: { name: 'Halloween', greet: 'Happy Halloween', sticker: 'pumpkin', when: (y) => new Date(y, 9, 31) },
  veterans: { name: 'Veterans Day', greet: 'Today is Veterans Day', sticker: 'star', when: (y) => new Date(y, 10, 11) },
  thanksgiving: { name: 'Thanksgiving', greet: 'Happy Thanksgiving', sticker: 'turkey', off: true, when: (y) => nth(y, 10, 4, 4) },
  xmaseve: { name: 'Christmas Eve', greet: 'Merry Christmas Eve', sticker: 'santa', off: true, when: (y) => new Date(y, 11, 24) },
  christmas: { name: 'Christmas Day', greet: 'Merry Christmas', sticker: 'tree', off: true, when: (y) => new Date(y, 11, 25) },
  nye: { name: "New Year's Eve", greet: "Happy New Year's Eve", sticker: 'party', when: (y) => new Date(y, 11, 31) },
} satisfies Record<string, Holiday>
export type HolidayId = keyof typeof HOLIDAYS

type Pair = { dark: string; light: string }
export interface Season {
  label: string
  /** first and last day of the look: a few days only (Dan, December 24, 2026). `to` gets the year `from` is in. */
  from: (y: number) => Date; to: (y: number) => Date
  /** the colour for people who did not pick their own. Checked for contrast, like the ones in lib/look.ts. */
  color: Pair; ink: Pair
  /** hung along the top of every page, and faded in the background */
  hang: StickerId[]
  /** the background: the colour of the sky, and what is along the bottom */
  sky: string; ground: 'hills' | 'snow' | 'sea' | 'city'
  /** what falls once when the app opens */
  fall: string[]
}
const plus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const day = (m: number, d: number) => (y: number) => new Date(y, m - 1, d)
const thanks = (y: number) => nth(y, 10, 4, 4)
const ink = { dark: '#0b1002', light: '#ffffff' }
const GREEN = { dark: '#4fe08a', light: '#0a6b36' }, GOLD = { dark: '#ffd34d', light: '#735400' }, PINK = { dark: '#ff8fc8', light: '#a8186c' }, BLUE = { dark: '#7fbcff', light: '#0b57b0' }, PURPLE = { dark: '#c3a1ff', light: '#6532c4' }, ORANGE = { dark: '#ff9d3f', light: '#944100' }, BROWN = { dark: '#f3b562', light: '#7d4a00' }
/** The looks of the year. When two fall on the same day, the first one in this list is used, so holidays go before seasons. */
export const SEASONS = {
  newyear: { label: 'New Year', from: day(12, 31), to: (y) => new Date(y + 1, 0, 2), color: GOLD, ink, hang: ['party', 'star', 'firework', 'star', 'party'], sky: '#5a4bd1', ground: 'city', fall: ['#ffd34d', '#dfe5ec', '#8fd3ff'] },
  valentine: { label: "Valentine's Day", from: day(2, 12), to: day(2, 14), color: PINK, ink, hang: ['heart', 'flower', 'heart', 'flower', 'heart'], sky: '#e0447c', ground: 'hills', fall: ['#ff8fc8', '#ff5d7a', '#ffd0e4'] },
  easter: { label: 'Easter', from: (y) => plus(easter(y), -3), to: (y) => plus(easter(y), 1), color: PURPLE, ink, hang: ['egg', 'bunny', 'flower', 'bunny', 'egg'], sky: '#b388ff', ground: 'hills', fall: ['#c3a1ff', '#ffe28a', '#9be8c0', '#ffb3d5'] },
  patrick: { label: "St. Patrick's Day", from: day(3, 15), to: day(3, 17), color: GREEN, ink, hang: ['clover', 'star', 'clover', 'star', 'clover'], sky: '#1fa35a', ground: 'hills', fall: ['#4fe08a', '#ffd34d', '#1fa35a'] },
  july4: { label: 'Fourth of July', from: day(7, 2), to: day(7, 5), color: BLUE, ink, hang: ['firework', 'star', 'melon', 'star', 'firework'], sky: '#3c5fd6', ground: 'city', fall: ['#ff5d5d', '#f4f4f5', '#5aa2ff'] },
  halloween: { label: 'Halloween', from: day(10, 28), to: day(10, 31), color: ORANGE, ink, hang: ['pumpkin', 'ghost', 'bat', 'ghost', 'pumpkin'], sky: '#7a4bd1', ground: 'hills', fall: ['#ff9d3f', '#9a6bff', '#5b5b66'] },
  thanksgiving: { label: 'Thanksgiving', from: (y) => plus(thanks(y), -3), to: (y) => plus(thanks(y), 1), color: BROWN, ink, hang: ['leaf', 'pie', 'turkey', 'pumpkin', 'leaf'], sky: '#d9822b', ground: 'hills', fall: ['#e08a2e', '#c4502a', '#f3c062'] },
  christmas: { label: 'Christmas', from: day(12, 23), to: day(12, 26), color: GREEN, ink, hang: ['tree', 'gift', 'santa', 'cane', 'snowman'], sky: '#1f8a5b', ground: 'snow', fall: ['#ffffff', '#cfe3ff'] },
  spring: { label: 'Spring', from: day(3, 20), to: day(3, 23), color: PINK, ink, hang: ['flower', 'clover', 'sun', 'clover', 'flower'], sky: '#5cc48d', ground: 'hills', fall: ['#ff8fc8', '#ffe28a', '#9be8c0'] },
  summer: { label: 'Summer', from: day(6, 21), to: day(6, 24), color: { dark: '#ffb84d', light: '#8a4b00' }, ink, hang: ['sun', 'palm', 'melon', 'palm', 'sun'], sky: '#2fa8dc', ground: 'sea', fall: ['#ffb84d', '#5fd0ff', '#ff8f70'] },
  autumn: { label: 'Fall', from: day(9, 22), to: day(9, 25), color: ORANGE, ink, hang: ['leaf', 'pumpkin', 'leaf', 'pie', 'leaf'], sky: '#c9642b', ground: 'hills', fall: ['#e08a2e', '#c4502a', '#f3c062'] },
  winter: { label: 'Winter', from: day(12, 20), to: day(12, 22), color: BLUE, ink, hang: ['snowman', 'tree', 'snowman', 'tree', 'snowman'], sky: '#5f8fe0', ground: 'snow', fall: ['#ffffff', '#cfe3ff'] },
} satisfies Record<string, Season>
export type SeasonId = keyof typeof SEASONS
/** How strong the background may be. Text stays easy to read on it, and a test checks that. */
export const SKY = 0.16
