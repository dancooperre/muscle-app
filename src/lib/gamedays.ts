import { SPORTS } from '../data/sports'
import { safeLines } from './allergens'
import { weekDays } from './daytarget'
import { atTime, clock, mins, timeText } from './freetime'
import { eventsOn } from './mycal'
import { withMoves, type CatchSource, type Move } from './planner'
import { overlap } from './restdays'
import { isStarted } from './session'
import type { Profile } from './types'
import { addDays, groupsOfDay, parseYmd, weekKey, weekdayIndex, ymd, type DayPlan } from './week'

/**
 * Games in their own calendar (Dan, December 24, 2026). The app finds them on the phone, asks if it is theirs,
 * and offers to keep the day before and the day itself free of lifting. Nothing moves without a yes.
 */
export interface Game { date: string; title: string; /** HH:MM, missing for an all-day event */ start?: string; /** they told us it is theirs */ mine: boolean }

const SPORT_WORDS = SPORTS.flatMap((s) => [s.label.toLowerCase(), ...(s.also ?? [])]).filter((w) => !w.includes(' or ') && w !== 'dance').concat('wrestling', 'cheer', 'basketball', 'rugby', 'dance', 'xc')
const has = (t: string, words: readonly string[]) => words.some((w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(t))
/** Not something they play in themselves. */
const NOT = /\b(night|board|video|card|watch(ing)?|tickets?|part(y|ies)|practice|training|tryouts?|store|release|meeting|sign ?up|registration|fundraiser|pictures?|banquet|refs?|bowl)\b/
const SURE = /\b(games?|scrimmages?|tournaments?|tourneys?|playoffs?|championships?|regattas?|half marathon|marathon|triathlon|5k|10k|vs\.?)(?![a-z0-9])/
/** Words that also mean other things, so they only count next to a sport: "swim meet", but not "Meet Alex". */
const MAYBE = /\b(meet|match(es)?|race|competition|finals?|invitational|dual|bouts?|recital|showcase|nationals|regionals)\b/
export function looksLikeGame(title: string): boolean {
  const t = title.toLowerCase()
  return !NOT.test(t) && (SURE.test(t) || (MAYBE.test(t) && has(t, SPORT_WORDS)))
}

const norm = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ')
/** A no counts for every event with that name, such as the games of a sister. A yes too: it is the same team. */
export const mineKey = (title: string): string => `mygame:${norm(title)}`
export const notMineKey = (title: string): string => `notgame:${norm(title)}`
const AHEAD = 7

/** Games from today until a week from now, one a day, the first one of the day. */
export function gamesAhead(s: Pick<CatchSource, 'planner'>, today: string): Game[] {
  const { planner } = s, out: Game[] = []
  for (let n = 0; n <= AHEAD; n++) {
    const d = addDays(parseYmd(today), n), date = ymd(d), from = atTime(date, '00:00')
    const own = (planner.starts ?? []).filter((x) => x.kind === 'sport' && x.when === 'game' && (x.date ? x.date === date : x.days.includes(weekdayIndex(d)) && !(x.from && x.from > date)))
      .map((x): Game => ({ date, title: 'Game', start: x.start, mine: true }))
    const cal = eventsOn(planner, [date]).filter((e) => e.start >= from && looksLikeGame(e.title) && !planner.asked[notMineKey(e.title)])
      .map((e): Game => { const at = new Date(e.start); return { date, title: e.title, ...(e.day ? {} : { start: clock(at.getHours() * 60 + at.getMinutes()) }), mine: !!planner.asked[mineKey(e.title)] } })
    // the one they said is theirs comes before one we still have to ask about
    const all = [...own, ...cal].sort((a, b) => Number(b.mine) - Number(a.mine) || (a.start ?? '').localeCompare(b.start ?? ''))
    if (all[0]) out.push(all[0])
  }
  return out
}

export const moveKey = (date: string): string => `gamemove:${date}`
export interface GameOffer { moves: Move[]; /** workouts too close to the game that have no better day */ stuck: DayPlan[]; /** the ones that move, in the same order as `moves` */ days: DayPlan[] }
/** Lifting on the day of a game or the day before it, and a free day for it in the same week. */
export function gameOffer(s: CatchSource, p: Profile, game: Game, today: string, games: Game[] = [game]): GameOffer | undefined {
  if (!game.mine || s.planner.asked[moveKey(game.date)]) return undefined
  const near = new Set(games.filter((g) => g.mine).flatMap((g) => [g.date, ymd(addDays(parseYmd(g.date), -1))]))
  const daysOf = (date: string, moves: Record<string, string>) => weekDays({ ...s, moves }, p, weekKey(parseYmd(date)), today).days
  const did = (d: DayPlan) => !!d.doneBy || isStarted(s.sessions[d.date])
  const out: GameOffer = { moves: [], stuck: [], days: [] }
  for (const date of [ymd(addDays(parseYmd(game.date), -1)), game.date]) {
    if (date < today) continue
    const now = withMoves(s.moves, out.moves), days = daysOf(date, now), d = days.find((x) => x.date === date)
    if (!d || d.focus === 'Rest' || did(d)) continue
    const free = days.filter((x) => x.date >= today && x.focus === 'Rest' && !near.has(x.date) && !x.off && !x.holiday && !x.busy && !x.spent && !did(x))
      .filter((x) => !days.some((y) => y.date !== date && Math.abs(y.day - x.day) === 1 && overlap(groupsOfDay(y), groupsOfDay(d))))
      .sort((a, b) => Math.abs(a.day - d.day) - Math.abs(b.day - d.day) || a.day - b.day)
    // the real planner has the last word: only offer what it will really show
    const to = free.find((x) => { const after = daysOf(date, withMoves(now, [{ from: date, to: x.date }])); return after[x.day].focus === d.focus && after[x.day].label === d.label && after[d.day].focus === 'Rest' })
    if (to) { out.moves.push({ from: date, to: to.date }); out.days.push(d) } else out.stuck.push(d)
  }
  return out.moves.length || out.stuck.length ? out : undefined
}

/** What to eat around it, for every age, without numbers of food. Nothing they are allergic to. */
export function gameFood(p: Partial<Profile>, game: Game, today: string): string[] {
  if (game.date !== today) return safeLines(['Eat all your meals today, with rice, potatoes or fruit at each one.', 'Drink water through the day.', 'Go to bed on time tonight.'], p)
  const at = game.start ? mins(game.start) : undefined, t = (before: number) => timeText(clock(at! - before))
  return safeLines([
    at === undefined ? 'Have a full meal 3 to 4 hours before you start.' : at >= 10 * 60 + 30 ? `Have a full meal around ${t(210)}, with foods you know.` : 'You start early, so have a light breakfast you know, as soon as you are up.',
    at !== undefined && at >= 7 * 60 ? `Something small around ${t(60)}, such as a banana.` : 'Something small an hour before, such as a banana.',
    'Rice, potatoes and fruit give you energy.', 'Within 2 hours after it, eat a meal with protein.',
  ], p)
}
