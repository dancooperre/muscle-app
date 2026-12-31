import type { Position, Sport } from '../data/sports'
import type { Extra } from './season'
import type { Profile } from './types'

/**
 * Care for what some positions ask of a body (Dan, December 31, 2026): a big range of motion, weight on the hands, hanging on the fingers,
 * and sports where people get told to be small. Sources are in seasonsources.ts. A doctor or physical therapist should read the wording before launch.
 */
type P = Partial<Profile>
const minor = (p: P) => (p.age ?? 0) < 18

export function careExtras(p: P, pos: Position): Extra[] {
  const out: Extra[] = [], young = minor(p), sore = p.injuries ?? []
  if (pos.bends) out.push({
    id: 'flex', title: 'Flexibility', times: '3 to 5 days a week',
    how: `${sore.includes('lower back') ? 'You told us about a sore lower back, so leave out backbends until it feels fine. ' : ''}Get warm first: 5 easy minutes, leg swings and arm circles. After practice, hold each stretch twice for 30 seconds on each side: front of the hip, back of the thigh, inside of the thigh, calves and shoulders. It should pull, never hurt, and nobody should push you down into a split. Then use your new range: 5 slow leg lifts to the front and side, held for 2 seconds. Do your joints already bend very far? Then skip the extra stretching and build strength.`,
    why: `In 188 studies with 8,095 adults, about 8 minutes of stretching a week for each muscle gave the full gain, and more did not help.${young ? ' Those were grown-ups, so go gently while you grow.' : ''} In 15 small studies, strength training made dancers stronger and more powerful, and none of them found that it hurt their flexibility.`,
  })
  if (pos.hands) out.push({
    id: 'wrist', title: 'Wrists and shoulders', times: 'Before you go on your hands',
    how: `${sore.includes('wrist') ? 'You told us about a sore wrist. Stay off your hands until it feels fine. After that: ' : ''}10 slow wrist circles each way, 10 gentle rocks over your hands on all fours, and 10 shoulder blade push-ups with straight arms. Add time on your hands, or under someone else, a little each week, and do leg skills in between so your wrists get a break. Never take a painkiller to keep going. ${young ? 'Tell an adult about wrist or elbow pain, and see a doctor when it stays: your bones are still growing there.' : 'Wrist or elbow pain that stays is for a doctor.'}`,
    why: 'The American Academy of Pediatrics says wrists can carry 2 to 4 times body weight in gymnastics. In a study of cheer injuries, bases hurt their wrists almost 5 times as often as flyers did.',
  })
  if (pos.grips) out.push({
    id: 'finger', title: 'Fingers', times: 'Every climbing day',
    how: `Warm up with 10 minutes of easy climbing before anything hard. Rest at least one day after a day of small holds. ${young ? 'Under 18: no campus board with your feet off, and no jumps between small holds. Work on footwork and moving well instead. A finger that hurts at the middle joint means no climbing until a doctor has looked at it.' : 'Save the campus board for when you have years of climbing behind you, and do it first, not when you are tired.'}`,
    why: 'The British Mountaineering Council advises against campus boards with the feet off under 18, because the growth plates in the fingers are still open and can be damaged for good.',
  })
  return out
}

/** Sports that are judged on looks: enough food comes first, at every age. */
export const eatEnough = (p: P): string =>
  `Food is what lets you jump, land and heal. Always tired, often hurt${p.sex === 'male' ? '' : ', or periods that stop or skip'}? Eat more and talk to a doctor${minor(p) ? ', with a parent' : ''}.`

/** "game" becomes the word of their sport: a meet, a race, a show. */
export const inWordsOf = (sport: Sport, text: string): string => (sport.event ? text.replace(/\bgame(s?)\b/g, (_, s: string) => plural(sport.event!, !!s)) : text)
const plural = (w: string, many: boolean) => (many ? `${w}${w === 'match' ? 'es' : 's'}` : w)
