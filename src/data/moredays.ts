import type { StickerId } from '../components/Sticker'
import { easter, type HolidayId } from './holidays'

/**
 * The other holidays of the calendar, next to the big ones in holidays.ts (Dan, December 24, 2026). The list follows Google's calendars for the
 * United States and for religions. Dates are worked out by rules, so they never run out. Only Diwali and Holi come from a table.
 * These have a picture and a colour in the calendar. They are never off days, have no badge, and never change the colours of the whole app.
 */
export const GROUPS = { us: 'United States', fun: 'Fun days', christian: 'Christian', jewish: 'Jewish', muslim: 'Muslim', world: 'Hindu, Asian and more' } as const
export type GroupId = keyof typeof GROUPS
export interface MoreDay { name: string; sticker: StickerId; /** white words go on it, so it has to be dark enough: checked in alldays.test.ts */ color: string; group: GroupId; note?: string; when: (y: number) => Date[] }

const day = (m: number, d: number) => (y: number) => [new Date(y, m - 1, d)]
/** The nth weekday (0 = Sunday) of a month. */
const nth = (m: number, weekday: number, n: number, plus = 0) => (y: number) => [new Date(y, m - 1, 1 + ((weekday - new Date(y, m - 1, 1).getDay() + 7) % 7) + (n - 1) * 7 + plus)]
const last = (m: number, weekday: number, plus = 0) => (y: number) => { const end = new Date(y, m, 0); return [new Date(y, m - 1, end.getDate() - ((end.getDay() - weekday + 7) % 7) + plus)] }
const fromEaster = (n: number) => (y: number) => { const e = easter(y); return [new Date(y, e.getMonth(), e.getDate() + n)] }
/** Orthodox Easter: the Julian rule, on our calendar. */
const orthodox = (y: number) => { const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7, m = Math.floor((d + e + 114) / 31); return [new Date(y, m - 1, ((d + e + 114) % 31) + 1 + (Math.floor(y / 100) - Math.floor(y / 400) - 2))] }

type Cal = 'hebrew' | 'islamic-umalqura' | 'chinese'
const seen = new Map<string, Record<string, Date[]>>()
/** Every day of a year by its date in another calendar, such as "10/1". The phone knows these calendars itself. */
function yearIn(cal: Cal, y: number): Record<string, Date[]> {
  const key = `${cal}${y}`, old = seen.get(key)
  if (old) return old
  const out: Record<string, Date[]> = {}
  try {
    const f = new Intl.DateTimeFormat(`en-u-ca-${cal}`, { month: cal === 'hebrew' ? 'long' : 'numeric', day: 'numeric' })
    if (f.resolvedOptions().calendar === cal) for (let d = new Date(y, 0, 1, 12); d.getFullYear() === y; d = new Date(y, d.getMonth(), d.getDate() + 1, 12)) {
      const p = f.formatToParts(d), of = (t: string) => p.find((x) => x.type === t)?.value ?? ''
      ;(out[`${of('month')}/${of('day')}`] ??= []).push(new Date(y, d.getMonth(), d.getDate()))
    }
  } catch { /* a very old phone: these days are left out */ }
  seen.set(key, out)
  return out
}
const other = (cal: Cal, ...dates: string[]) => (y: number): Date[] => { const all = yearIn(cal, y); return all[dates.find((d) => all[d]) ?? ''] ?? [] }
const jew = (...d: string[]) => other('hebrew', ...d), mus = (d: string) => other('islamic-umalqura', d)
const table = (t: Record<number, [number, number]>) => (y: number) => (t[y] ? [new Date(y, t[y][0] - 1, t[y][1])] : [])
/** Lunar New Year. Phones are a day off when the new moon comes close to midnight in Beijing (2027 and 2030), so these are the published dates. */
const LUNAR: Record<number, [number, number]> = { 2026: [2, 17], 2027: [2, 6], 2028: [1, 26], 2029: [2, 13], 2030: [2, 3], 2031: [1, 23], 2032: [2, 11], 2033: [1, 31], 2034: [2, 19], 2035: [2, 8] }
const chi = (d: string, after?: number) => (y: number): Date[] => (after !== undefined && LUNAR[y] ? [new Date(y, LUNAR[y][0] - 1, LUNAR[y][1] + after)] : other('chinese', d)(y))

const EVE = 'It starts the evening before.', MOON = 'It can be a day earlier or later, because it follows the moon.'
const RED = '#a11226', BLUE = '#1f4fa3', NAVY = '#1b3565', GREEN = '#17663a', GOLD = '#8a5200', PURPLE = '#6a2fa0', PINK = '#a8246b', TEAL = '#0c6170', GREY = '#454b57', ORANGE = '#a0410c'
export const MORE_DAYS = {
  // on Google's calendar for the United States
  mlk: { name: 'Martin Luther King Jr. Day', sticker: 'dove', color: NAVY, group: 'us', when: nth(1, 1, 3) },
  presidents: { name: "Presidents' Day", sticker: 'flag', color: BLUE, group: 'us', when: nth(2, 1, 3) },
  clockon: { name: 'Clocks go forward 1 hour', sticker: 'clock', color: TEAL, group: 'us', note: 'You lose an hour of sleep, so go to bed a little earlier.', when: nth(3, 0, 2) },
  tax: { name: 'Tax Day', sticker: 'coin', color: GREY, group: 'us', note: 'The deadline moves when it falls on a weekend or a holiday.', when: day(4, 15) },
  cinco: { name: 'Cinco de Mayo', sticker: 'drum', color: GREEN, group: 'us', when: day(5, 5) },
  flag: { name: 'Flag Day', sticker: 'flag', color: RED, group: 'us', when: day(6, 14) },
  columbus: { name: "Columbus Day and Indigenous Peoples' Day", sticker: 'earth', color: TEAL, group: 'us', when: nth(10, 1, 2) },
  election: { name: 'Election Day', sticker: 'ballot', color: BLUE, group: 'us', when: nth(11, 1, 1, 1) },
  clockoff: { name: 'Clocks go back 1 hour', sticker: 'clock', color: PURPLE, group: 'us', note: 'You get an extra hour of sleep.', when: nth(11, 0, 1) },
  blackfriday: { name: 'Black Friday', sticker: 'bag', color: '#33363d', group: 'us', when: nth(11, 4, 4, 1) },
  armed: { name: 'Armed Forces Day', sticker: 'star', color: NAVY, group: 'us', when: nth(5, 6, 3) },
  patriot: { name: 'Patriot Day', sticker: 'candle', color: NAVY, group: 'us', when: day(9, 11) },
  constitution: { name: 'Constitution Day', sticker: 'flag', color: GOLD, group: 'us', when: day(9, 17) },
  pearl: { name: 'Pearl Harbor Remembrance Day', sticker: 'candle', color: NAVY, group: 'us', when: day(12, 7) },
  kwanzaa: { name: 'Kwanzaa begins', sticker: 'candle', color: GREEN, group: 'us', when: day(12, 26) },
  // fun days
  groundhog: { name: 'Groundhog Day', sticker: 'groundhog', color: GOLD, group: 'fun', when: day(2, 2) },
  women: { name: "International Women's Day", sticker: 'flower', color: PURPLE, group: 'fun', when: day(3, 8) },
  pi: { name: 'Pi Day', sticker: 'pie', color: TEAL, group: 'fun', when: day(3, 14) },
  april: { name: "April Fools' Day", sticker: 'mask', color: PINK, group: 'fun', when: day(4, 1) },
  earthday: { name: 'Earth Day', sticker: 'earth', color: GREEN, group: 'fun', when: day(4, 22) },
  office: { name: "Administrative Professionals' Day", sticker: 'flower', color: BLUE, group: 'fun', when: (y) => { const [s] = last(4, 6)(y); return [new Date(y, 3, s.getDate() - 3)] } },
  arbor: { name: 'Arbor Day', sticker: 'leaf', color: GREEN, group: 'fun', when: last(4, 5) },
  starwars: { name: 'Star Wars Day', sticker: 'star', color: '#33363d', group: 'fun', when: day(5, 4) },
  nurses: { name: 'Nurses Day', sticker: 'heart', color: RED, group: 'fun', when: day(5, 6) },
  pride: { name: 'Pride Month begins', sticker: 'heart', color: PURPLE, group: 'fun', when: day(6, 1) },
  yoga: { name: 'International Day of Yoga', sticker: 'sun', color: ORANGE, group: 'fun', when: day(6, 21) },
  icecream: { name: 'National Ice Cream Day', sticker: 'melon', color: PINK, group: 'fun', when: nth(7, 0, 3) },
  friends: { name: 'Friendship Day', sticker: 'heart', color: TEAL, group: 'fun', when: nth(8, 0, 1) },
  grandparents: { name: "Grandparents' Day", sticker: 'flower', color: GREEN, group: 'fun', when: nth(9, 1, 1, 6) },
  teachers: { name: "World Teachers' Day", sticker: 'star', color: GOLD, group: 'fun', when: day(10, 5) },
  boss: { name: "Boss's Day", sticker: 'coin', color: NAVY, group: 'fun', when: day(10, 16) },
  sweetest: { name: 'Sweetest Day', sticker: 'heart', color: PINK, group: 'fun', when: nth(10, 6, 3) },
  men: { name: "International Men's Day", sticker: 'dumbbell', color: BLUE, group: 'fun', when: day(11, 19) },
  smallbiz: { name: 'Small Business Saturday', sticker: 'bag', color: TEAL, group: 'fun', when: nth(11, 4, 4, 2) },
  cyber: { name: 'Cyber Monday', sticker: 'bag', color: PURPLE, group: 'fun', when: nth(11, 4, 4, 4) },
  giving: { name: 'Giving Tuesday', sticker: 'gift', color: RED, group: 'fun', when: nth(11, 4, 4, 5) },
  // Christian
  epiphany: { name: "Epiphany (Three Kings' Day)", sticker: 'star', color: PURPLE, group: 'christian', when: day(1, 6) },
  mardigras: { name: 'Mardi Gras', sticker: 'mask', color: PURPLE, group: 'christian', when: fromEaster(-47) },
  ash: { name: 'Ash Wednesday', sticker: 'cross', color: GREY, group: 'christian', when: fromEaster(-46) },
  palm: { name: 'Palm Sunday', sticker: 'palm', color: GREEN, group: 'christian', when: fromEaster(-7) },
  maundy: { name: 'Maundy Thursday', sticker: 'cross', color: PURPLE, group: 'christian', when: fromEaster(-3) },
  goodfriday: { name: 'Good Friday', sticker: 'cross', color: GREY, group: 'christian', when: fromEaster(-2) },
  eastermonday: { name: 'Easter Monday', sticker: 'egg', color: PURPLE, group: 'christian', when: fromEaster(1) },
  orthodox: { name: 'Orthodox Easter', sticker: 'egg', color: RED, group: 'christian', when: orthodox },
  ascension: { name: 'Ascension Day', sticker: 'dove', color: BLUE, group: 'christian', when: fromEaster(39) },
  pentecost: { name: 'Pentecost', sticker: 'dove', color: RED, group: 'christian', when: fromEaster(49) },
  saints: { name: "All Saints' Day", sticker: 'candle', color: GOLD, group: 'christian', when: day(11, 1) },
  dead: { name: "Day of the Dead (All Souls' Day)", sticker: 'flower', color: ORANGE, group: 'christian', when: day(11, 2) },
  advent: { name: 'First Sunday of Advent', sticker: 'candle', color: PURPLE, group: 'christian', when: (y) => { const x = new Date(y, 11, 25); return [new Date(y, 11, 25 - (x.getDay() || 7) - 21)] } },
  nicholas: { name: "St. Nicholas Day", sticker: 'santa', color: RED, group: 'christian', when: day(12, 6) },
  guadalupe: { name: 'Our Lady of Guadalupe', sticker: 'flower', color: GREEN, group: 'christian', when: day(12, 12) },
  // Jewish
  tubishvat: { name: 'Tu BiShvat', sticker: 'leaf', color: GREEN, group: 'jewish', note: EVE, when: jew('Shevat/15', 'Shvat/15') },
  purim: { name: 'Purim', sticker: 'mask', color: PURPLE, group: 'jewish', note: EVE, when: jew('Adar II/14', 'Adar/14') },
  passover: { name: 'Passover begins', sticker: 'moon', color: BLUE, group: 'jewish', note: EVE, when: jew('Nisan/15') },
  shoah: { name: 'Holocaust Remembrance Day', sticker: 'candle', color: GREY, group: 'jewish', note: 'Some years it is held a day earlier or later.', when: (y) => jew('Nisan/27')(y).map((d) => new Date(y, d.getMonth(), d.getDate() + (d.getDay() === 5 ? -1 : d.getDay() === 0 ? 1 : 0))) },
  shavuot: { name: 'Shavuot', sticker: 'flower', color: GREEN, group: 'jewish', note: EVE, when: jew('Sivan/6') },
  roshhashanah: { name: 'Rosh Hashanah', sticker: 'party', color: GOLD, group: 'jewish', note: EVE, when: jew('Tishri/1') },
  yomkippur: { name: 'Yom Kippur', sticker: 'candle', color: NAVY, group: 'jewish', note: `${EVE} Many people fast, so take it easy.`, when: jew('Tishri/10') },
  sukkot: { name: 'Sukkot begins', sticker: 'leaf', color: ORANGE, group: 'jewish', note: EVE, when: jew('Tishri/15') },
  simchat: { name: 'Simchat Torah', sticker: 'star', color: BLUE, group: 'jewish', note: EVE, when: jew('Tishri/23') },
  hanukkah: { name: 'Hanukkah begins', sticker: 'menorah', color: BLUE, group: 'jewish', note: `${EVE} It lasts 8 days.`, when: jew('Kislev/25') },
  // Muslim
  ramadan: { name: 'Ramadan begins', sticker: 'moon', color: PURPLE, group: 'muslim', note: `${MOON} Fasting? Train after your evening meal, and drink plenty.`, when: mus('9/1') },
  eidfitr: { name: 'Eid al-Fitr', sticker: 'moon', color: GREEN, group: 'muslim', note: MOON, when: mus('10/1') },
  eidadha: { name: 'Eid al-Adha', sticker: 'moon', color: TEAL, group: 'muslim', note: MOON, when: mus('12/10') },
  muharram: { name: 'Islamic New Year', sticker: 'moon', color: NAVY, group: 'muslim', note: MOON, when: mus('1/1') },
  ashura: { name: 'Ashura', sticker: 'moon', color: GREY, group: 'muslim', note: MOON, when: mus('1/10') },
  mawlid: { name: "The Prophet's Birthday", sticker: 'moon', color: GREEN, group: 'muslim', note: MOON, when: mus('3/12') },
  // Hindu, Asian and more
  lunar: { name: 'Lunar New Year', sticker: 'lantern', color: RED, group: 'world', when: chi('1/1', 0) },
  lantern: { name: 'Lantern Festival', sticker: 'lantern', color: ORANGE, group: 'world', when: chi('1/15', 14) },
  dragonboat: { name: 'Dragon Boat Festival', sticker: 'lantern', color: TEAL, group: 'world', when: chi('5/5') },
  midautumn: { name: 'Mid-Autumn Festival', sticker: 'moon', color: GOLD, group: 'world', when: chi('8/15') },
  holi: { name: 'Holi', sticker: 'paint', color: PINK, group: 'world', note: 'Some places celebrate it a day earlier or later.', when: table({ 2026: [3, 4], 2027: [3, 22], 2028: [3, 11], 2029: [3, 1], 2030: [3, 20], 2031: [3, 9] }) },
  diwali: { name: 'Diwali', sticker: 'lamp', color: ORANGE, group: 'world', note: 'The festival of lights lasts 5 days.', when: table({ 2026: [11, 8], 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 26], 2031: [11, 14], 2032: [11, 2], 2033: [10, 22], 2034: [11, 10], 2035: [10, 30] }) },
  boxing: { name: 'Boxing Day', sticker: 'gift', color: GREEN, group: 'world', when: day(12, 26) },
} satisfies Record<string, MoreDay>
export type MoreId = keyof typeof MORE_DAYS

/** The colour of a big holiday in the calendar. TypeScript asks for a new one. */
export const BIG_COLOR: Record<HolidayId, string> = {
  newyear: PURPLE, valentine: PINK, patrick: GREEN, easter: PURPLE, mothers: PINK, memorial: NAVY, juneteenth: RED, fathers: BLUE, july4: RED, labor: BLUE,
  halloween: ORANGE, veterans: NAVY, thanksgiving: ORANGE, xmaseve: GREEN, christmas: RED, nye: NAVY,
}
