import type { Extra, Phase } from './season'
import type { Profile } from './types'

/**
 * Kickers and punters (Dan, December 30, 2026): how much to kick, and how to keep the hips loose.
 * The limits come from kicking coaches, not from studies (see seasonsources.ts). Under 14 nobody gives a number, so ours is a careful choice.
 */
export type KickAge = 'child' | 'teen' | 'adult'
export const kickAge = (age: number | undefined): KickAge => ((age ?? 0) < 14 ? 'child' : (age ?? 0) < 18 ? 'teen' : 'adult')
/** The most balls in one day, punts, kickoffs and warm-up kicks together. */
export const KICK_CAP: Record<KickAge, number> = { child: 20, teen: 40, adult: 50 }
/** Kicking days a week outside the season, never two in a row. */
export const KICK_DAYS: Record<KickAge, number> = { child: 2, teen: 3, adult: 3 }

/** The most balls a day in this part of the year. Getting ready starts at 25 and goes up by 5 a week. */
export function kickMax(age: number | undefined, phase: Phase, week = 1): number {
  const cap = KICK_CAP[kickAge(age)]
  return phase === 'pre' ? Math.min(cap, 20 + 5 * Math.max(1, week)) : phase === 'in' ? Math.min(cap, 40) : cap
}

const COUNT = 'Count every ball: field goals, kickoffs, punts, warm-up kicks and balls you kick in another sport.'
export function kickExtras(p: Partial<Profile>, phase: Phase, week = 1): Extra[] {
  const who = kickAge(p.age), max = kickMax(p.age, phase, week), days = KICK_DAYS[who]
  const sore = (p.injuries ?? []).filter((x) => x === 'knee' || x === 'lower back')
  const stop = who === 'adult' ? 'Stop when your swing gets sloppy, or when your groin, hip or thigh hurts.' : 'Stop when your swing gets sloppy. Pain in your groin, hip or thigh means no kicking until a doctor has looked at it.'
  const how = phase === 'in'
    ? who === 'child' ? `Practices and games are enough, with no extra kicking at home. ${COUNT} ${stop}`
      : `Your biggest day comes early in the week, then less every day: about ${max - 10} to ${max} balls, then 25 to 30, then 15 to 20. The day before a game, 5 easy ones or none, and the day after it, none. ${COUNT} ${stop}`
    : `At least one day of rest between kicking days. ${phase === 'pre' && who !== 'child' ? `Start low and add about 5 balls a day each week, up to ${KICK_CAP[who]}. ` : ''}Start with short, easy kicks and make fewer of them full power. Kick before you train your legs, or on another day. ${COUNT} ${stop}`
  return [
    {
      id: 'kick', title: 'Kicking', times: phase === 'in' && who === 'child' ? `At most ${max} balls a day` : phase === 'in' ? `At most ${max} balls a day, less each day before a game` : `${days} days a week, at most ${max} balls a day`,
      how: sore.length ? `You told us about a sore ${sore.join(' and ')}. Do not kick until it feels fine, and ask a doctor or physical therapist when it stays. After that: ${how}` : how,
      why: `Kicking coaches advise high school kickers to stay at 40 to 45 balls a day, and warn that more than 50 tires the muscles. There is no good study on the exact number${who === 'child' ? ', and nobody gives one for your age, so we chose a low one' : who === 'teen' ? ', so we stay at the low end while you grow' : ''}. In 20 years of NFL injuries, about half of what kickers and punters had was a muscle or tendon, mostly in the legs. Your coach or doctor may give you less, and that wins.`,
    },
    {
      id: 'flex', title: 'Flexible hips', times: 'Every kicking day',
      how: 'Before: jog 5 minutes, then 10 leg swings to the front and 10 to the side with each leg, and 10 walking lunges. After: hold a stretch for the front of the hip, the front of the thigh, the back of the thigh and the inside of the thigh, 30 seconds each side. It should pull, never hurt.',
      why: 'In a small study of soccer players, the ball went faster after moving stretches and slower after long holds. So move before you kick, and hold stretches after. Stretching alone does not prevent injuries: the strength work for your groin and hamstrings does that.',
    },
  ]
}
