import type { TrainTime } from './types'

/** The parts of the day people can like. "Don't care" can not be combined with the others. */
export const TRAIN_TIMES: { value: TrainTime; label: string; hint: string }[] = [
  { value: 'morning', label: 'Morning', hint: 'Before noon' },
  { value: 'afternoon', label: 'Afternoon', hint: 'Noon to 5 PM' },
  { value: 'evening', label: 'Evening', hint: '5 to 9 PM' },
  { value: 'night', label: 'Night', hint: 'After 9 PM' },
  { value: 'any', label: "Don't care", hint: 'Any time is fine' },
]
type Part = Exclude<TrainTime, 'any'>
/** From and until, in minutes of the day, and a usual start for people who like that part. */
const PARTS: Record<Part, { from: number; to: number; start: string }> = {
  morning: { from: 0, to: 720, start: '08:00' }, afternoon: { from: 720, to: 1020, start: '15:00' },
  evening: { from: 1020, to: 1260, start: '18:00' }, night: { from: 1260, to: 1440, start: '21:00' },
}
const ORDER = Object.keys(PARTS) as Part[]
const minsOf = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const partsOf = (likes: TrainTime[] | undefined): Part[] => (!likes || likes.includes('any') ? [] : ORDER.filter((x) => likes.includes(x)))

/** The hours they like. Empty means every time is fine. */
export const windowsOf = (likes: TrainTime[] | undefined): [number, number][] => partsOf(likes).map((x) => [PARTS[x].from, PARTS[x].to])
export const partOf = (time: string): Part => ORDER.find((x) => minsOf(time) < PARTS[x].to) ?? 'night'

/** Their usual start stays when it fits what they like. Else it moves to the closest part of the day that does. */
export function usualFor(likes: TrainTime[], now: string): string {
  const parts = partsOf(likes), away = (x: Part) => Math.abs(minsOf(PARTS[x].start) - minsOf(now))
  if (!parts.length || parts.includes(partOf(now))) return now
  return PARTS[[...parts].sort((a, b) => away(a) - away(b))[0]].start
}
/** Whatever is stored, "don't care" is never combined with anything, and no answer means not asked. */
export function cleanTrainTimes(raw: unknown): TrainTime[] | undefined {
  if (!Array.isArray(raw)) return undefined
  if (raw.includes('any')) return ['any']
  const list = ORDER.filter((x) => raw.includes(x))
  return list.length ? list : undefined
}
export function likesText(likes: TrainTime[] | undefined): string {
  const parts = partsOf(likes)
  return parts.length ? `We suggest workouts for the ${parts.join(' or ')}.` : 'We suggest workouts at any time of the day.'
}
