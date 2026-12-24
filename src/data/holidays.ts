import type { Colors } from '../lib/look'
import type { Theme } from '../lib/theme'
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

export interface Season {
  label: string
  /** first and last day of the look: a few days only (Dan, December 24, 2026). `to` gets the year `from` is in. */
  from: (y: number) => Date; to: (y: number) => Date
  /** every colour of the app in this look, for dark and light. Someone who picked their own colours keeps them. Checked for contrast. */
  look: Record<Theme, Colors>
  /** the stickers that belong to it. The scene along the top is in components/Stage.tsx, the card edges in trims.ts. */
  hang: StickerId[]
  /** what falls when the app opens and piles up at the bottom, and its colours */
  falls: 'snow' | 'leaf' | 'petal' | 'heart' | 'clover' | 'paper' | 'candy' | 'egg'; fall: string[]
}
const plus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const day = (m: number, d: number) => (y: number) => new Date(y, m - 1, d)
const thanks = (y: number) => nth(y, 10, 4, 4)
const C = (list: string): Colors => { const [bg, deep, surface, surface2, line, text, muted, accent, ink, hero] = list.split(' '); return { bg, deep, surface, surface2, line, text, muted, accent, ink, hero } }
/** The looks of the year. When two fall on the same day, the first one in this list is used, so holidays go before seasons. */
export const SEASONS = {
  newyear: { label: 'New Year', from: day(12, 31), to: (y) => new Date(y + 1, 0, 2), look: { dark: C('#1b1444 #0b0822 #110c2c #1e1745 #443a86 #fffbea #bfb6e0 #ffd34d #1a1300 #3b2c8c'), light: C('#ece7ff #faf8ff #ffffff #efecf9 #d2cbee #15102c #575072 #735400 #ffffff #fff0bf') }, hang: ['party', 'star', 'firework', 'star', 'party'], falls: 'paper', fall: ['#ffd34d', '#dfe5ec', '#8fd3ff'] },
  valentine: { label: "Valentine's Day", from: day(2, 12), to: day(2, 14), look: { dark: C('#4a0c2b #220414 #2a0718 #411027 #8a2b58 #fff1f6 #eab4ca #ff9ccb #2a0216 #7a1546'), light: C('#ffe0ec #fff5f9 #ffffff #fbeaf1 #f0c7d8 #2a0d1a #6d4656 #b0145c #ffffff #ffc9de') }, hang: ['heart', 'flower', 'heart', 'flower', 'heart'], falls: 'heart', fall: ['#ff8fc8', '#ff5d7a', '#ffd0e4'] },
  easter: { label: 'Easter', from: (y) => plus(easter(y), -3), to: (y) => plus(easter(y), 1), look: { dark: C('#2b1b52 #150c2b #1a1036 #2a1c50 #59438f #f9f4ff #c9bbe6 #ffe28a #1f1600 #154538'), light: C('#f1e6ff #f3fff4 #ffffff #f1ecf8 #dccfee #1c1330 #584c6e #6532c4 #ffffff #d5f5e0') }, hang: ['egg', 'bunny', 'flower', 'bunny', 'egg'], falls: 'egg', fall: ['#c3a1ff', '#ffe28a', '#9be8c0', '#ffb3d5'] },
  patrick: { label: "St. Patrick's Day", from: day(3, 15), to: day(3, 17), look: { dark: C('#063a20 #031b0f #062414 #0d3520 #1f6b41 #f1fff4 #a9d3b8 #ffd34d #1a1300 #0a4726'), light: C('#dbf4e2 #f6fff6 #ffffff #e6f3e9 #bfdfc9 #0a1f12 #3f5a48 #0a6b36 #ffffff #fff1b8') }, hang: ['clover', 'star', 'clover', 'star', 'clover'], falls: 'clover', fall: ['#4fe08a', '#ffd34d', '#1fa35a'] },
  july4: { label: 'Fourth of July', from: day(7, 2), to: day(7, 5), look: { dark: C('#0d1f52 #060d26 #091638 #142552 #34509c #f6f8ff #b4c2e6 #ffa3a3 #2a0505 #6e1424'), light: C('#e2eaff #ffffff #ffffff #e9edf8 #c9d3ee #0d1430 #4a5476 #b3121f #ffffff #ffd9dc') }, hang: ['firework', 'star', 'melon', 'star', 'firework'], falls: 'paper', fall: ['#ff5d5d', '#f4f4f5', '#5aa2ff'] },
  halloween: { label: 'Halloween', from: day(10, 28), to: day(10, 31), look: { dark: C('#2a1140 #0f0618 #180a26 #281439 #5b3480 #fbf3ff #c8aee0 #ff9d3f #1f0d00 #5c2804'), light: C('#f0e4fb #fff3e4 #ffffff #f1eaf6 #d9c8ea #1d0f2b #5a4a6b #944100 #ffffff #ffdcb3') }, hang: ['pumpkin', 'ghost', 'bat', 'ghost', 'pumpkin'], falls: 'candy', fall: ['#ff9d3f', '#9a6bff', '#5b5b66'] },
  thanksgiving: { label: 'Thanksgiving', from: (y) => plus(thanks(y), -3), to: (y) => plus(thanks(y), 1), look: { dark: C('#43200a #1f0d03 #271205 #3b1f0d #7d4a22 #fff5e8 #e0bd9b #ffc15c #251400 #702610'), light: C('#fbe6cb #fff8ed #ffffff #f6ebdc #e6cfae #26140a #664c36 #8a3d00 #ffffff #ffd9a3') }, hang: ['leaf', 'pie', 'turkey', 'pumpkin', 'leaf'], falls: 'leaf', fall: ['#e08a2e', '#c4502a', '#f3c062'] },
  christmas: { label: 'Christmas', from: day(12, 23), to: day(12, 26), look: { dark: C('#450b15 #1f0509 #26070c #3a1017 #7a2a35 #fff6ec #e6beb6 #ffd56b #2a1500 #0f4a2a'), light: C('#dfeaf6 #f3f8ff #ffffff #f1e9e4 #d8cfc8 #1d1113 #5f4a4c #b0121f #ffffff #d3efdb') }, hang: ['tree', 'gift', 'santa', 'cane', 'snowman'], falls: 'snow', fall: ['#ffffff', '#cfe3ff'] },
  spring: { label: 'Spring', from: day(3, 20), to: day(3, 23), look: { dark: C('#123f33 #071d17 #0a2820 #143a2f #2b6b57 #f3fff9 #aed4c5 #ffa6d3 #2a0518 #6b2450'), light: C('#dff6e6 #fff4fa #ffffff #e8f4ec #c4e2cf #0e2019 #465e53 #a8186c #ffffff #ffd9ec') }, hang: ['flower', 'clover', 'sun', 'clover', 'flower'], falls: 'petal', fall: ['#ff8fc8', '#ffe28a', '#9be8c0'] },
  summer: { label: 'Summer', from: day(6, 21), to: day(6, 24), look: { dark: C('#06415a #03202d #052b3c #0c3c52 #1f6c8a #f1fcff #a8d0e0 #ffc24d #221500 #5a3209'), light: C('#cdeffc #fff6de #ffffff #e4f3f8 #b9dfec #06202b #3d5a66 #7d4400 #ffffff #ffe6a3') }, hang: ['sun', 'palm', 'melon', 'palm', 'sun'], falls: 'petal', fall: ['#ffb84d', '#5fd0ff', '#ff8f70'] },
  autumn: { label: 'Fall', from: day(9, 22), to: day(9, 25), look: { dark: C('#47190a #200a04 #290d05 #3d190c #82391d #fff3ea #e5b9a1 #ffab57 #231000 #523605'), light: C('#fbdfc9 #fff7ea #ffffff #f7e8dc #e8c9b2 #29120a #694638 #8a3c00 #ffffff #ffe0a0') }, hang: ['leaf', 'pumpkin', 'leaf', 'pie', 'leaf'], falls: 'leaf', fall: ['#e08a2e', '#c4502a', '#f3c062'] },
  winter: { label: 'Winter', from: day(12, 20), to: day(12, 22), look: { dark: C('#0c2147 #071229 #0a1730 #132647 #2b4a7d #f2f8ff #aec3e0 #8fd0ff #04121f #12356a'), light: C('#dcebfa #f3f9ff #ffffff #e6eef7 #c5d6e8 #0f1a2a #4b5a70 #0b57b0 #ffffff #cfe6ff') }, hang: ['snowman', 'tree', 'snowman', 'tree', 'snowman'], falls: 'snow', fall: ['#ffffff', '#cfe3ff'] },
} satisfies Record<string, Season>
export type SeasonId = keyof typeof SEASONS
