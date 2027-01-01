import type { Pattern } from './exercises'
import { MORE_SPORTS } from './moresports'

/**
 * Sports and positions: what each one needs, where people get hurt, and what players usually weigh.
 * To add a sport or a position, add it here. sports.test.ts checks every line.
 * Weights are averages from studies of small groups (see SOURCES). They are shown to adults of the same sex only, as "common", never as a goal.
 */
export type Need = 'strength' | 'size' | 'power' | 'speed' | 'stamina'
/** 1 helps, 2 matters, 3 matters most */
export type Weight = 1 | 2 | 3
export type Area = 'hamstrings' | 'groin' | 'knees' | 'ankles' | 'shoulders' | 'elbows' | 'wrists' | 'fingers' | 'hips' | 'neck' | 'lower back' | 'shins'
export type SourceId = 'lockie' | 'johnson' | 'han' | 'vega' | 'kutac' | 'palao' | 'bevan'

export interface Common { /** kg */ kg: [number, number]; who: string; from: SourceId[] }
export interface Position {
  id: string
  label: string
  /** what this position does, in one line */
  job: string
  needs: Partial<Record<Need, Weight>>
  /** areas to keep strong, most important first */
  protect: Area[]
  /** the smaller exercises that go to the front of the workout, most important first */
  work: Pattern[]
  common?: { male?: Common; female?: Common }
  /** the position whose tests, drills and studies also fit this one */
  like?: string
  /** a heading above it in the list, such as Offense */
  group?: string
  /** from an older version: still works for people who picked it, never offered again */
  old?: true
  /** needs a big range of motion: a flexibility plan (lib/bodycare.ts) */
  bends?: true
  /** body weight, or someone else, on their hands: wrist care */
  hands?: true
  /** hangs on their fingers: finger care, with limits while they grow */
  grips?: true
  /** kicking is their job on the field: a kicking plan with limits, flexibility, and more leg work (lib/kicking.ts) */
  kicks?: true
}
export type SportGroup = 'team' | 'move' | 'run' | 'racket' | 'fight' | 'ice' | 'outside' | 'aim'
export interface Sport {
  id: string
  label: string
  /** where it stands in the picker. Never by boys or girls: every sport is for everyone */
  group: SportGroup
  /** one kind of stamina fits a sport better than the other */
  stamina: 'runs' | 'repeats'
  /** people who play in weight classes */
  classes?: boolean
  /** how they move when it is not running */
  by?: 'swim' | 'bike' | 'row' | 'paddle'
  /** other words people type for it */
  also?: string[]
  /** what a competition is called. Missing: a game */
  event?: 'meet' | 'race' | 'match' | 'competition' | 'show' | 'tournament'
  /** the list is kinds of the sport, not positions in a team */
  kinds?: true
  /** practice already has many jumps, so ours are counted with them */
  leaps?: true
  /** judged on looks too, so people get told to be small: we say the opposite */
  looks?: true
  /** from an older version: still works for people who picked it, never offered again */
  old?: true
  positions: Position[]
}
export const SPORT_GROUPS: Record<SportGroup, string> = {
  team: 'Team sports', move: 'Dance, cheer, gymnastics and skating', run: 'Running, swimming, cycling and rowing', racket: 'Racket sports, golf and bowling',
  fight: 'Wrestling, martial arts, lifting and climbing', ice: 'Snow and ice', outside: 'Board sports, horses, motors and sailing', aim: 'Shooting, archery, fishing and esports',
}

export const NEEDS: Record<Need, { label: string; train: string }> = {
  strength: { label: 'Strength', train: 'Get stronger on the big lifts: squat, hinge, press and row. Add reps first, then weight.' },
  size: { label: 'Muscle and size', train: 'Eat above what you burn and do all your sets. Good weight is mostly muscle, because extra fat slows you down.' },
  power: { label: 'Power and jumping', train: '3 sets of 3 to 5 jumps before you lift, 2 days a week. Rest 1 to 2 minutes, and land softly.' },
  speed: { label: 'Speed and quick turns', train: '4 to 6 short sprints of 10 to 30 yards, once or twice a week, on fresh legs. Walk back as your rest.' },
  stamina: { label: 'Stamina', train: '' },
}
export const STAMINA: Record<Sport['stamina'], string> = {
  runs: 'Mostly easy running, cycling, rowing or swimming at a pace where you can talk, plus one harder day a week.',
  repeats: 'Short hard efforts with short breaks, like your game: 15 seconds fast, 45 seconds easy, 6 to 10 times, once a week.',
}

export const AREAS: Record<Area, { label: string; how: string }> = {
  hamstrings: { label: 'Hamstrings', how: 'Leg curls or Nordic curls: kneel, have someone hold your ankles, and lower yourself slowly. In 15 studies with 8,459 athletes, Nordic curls cut hamstring injuries about in half.' },
  groin: { label: 'Groin', how: 'Side planks with your top foot on a bench, the lower leg free. Football clubs that did this kind of exercise had 41% less risk of groin problems.' },
  knees: { label: 'Knees', how: 'Single-leg work such as split squats and step-ups. Land softly from jumps, with your knees over your toes.' },
  ankles: { label: 'Ankles', how: 'Calf raises, and standing on one leg for 30 seconds. Close your eyes when that gets easy.' },
  shoulders: { label: 'Shoulders', how: 'Pull as much as you press. Add face pulls, band pull-aparts or floor Y raises for the back of your shoulders.' },
  elbows: { label: 'Elbows', how: 'Curls and forearm work, and real rest days from throwing or serving. Do not play through elbow pain.' },
  wrists: { label: 'Wrists', how: 'Slow wrist circles before you start, then curls and carries for a strong grip. Build up time on your hands slowly. Wrist pain that stays is for a doctor, most of all while you grow.' },
  fingers: { label: 'Fingers', how: 'Warm them up slowly and take real rest days. A finger that still hurts after a few days needs a doctor, most of all while you grow.' },
  hips: { label: 'Hips', how: 'Glute bridges, side planks and single-leg work. Strong hips let you use the range that stretching gives you.' },
  neck: { label: 'Neck', how: 'Ask your coach to show you safe neck exercises. Never load your neck alone or without being shown how.' },
  'lower back': { label: 'Lower back', how: 'Planks, dead bugs and hinges with light weight and a flat back.' },
  shins: { label: 'Shins', how: 'Calf raises with straight and bent knees. Add running distance slowly.' },
}

const legs: Pattern[] = ['legCurl', 'lunge', 'core', 'calf']
const men = (lo: number, hi: number, who: string, ...from: SourceId[]) => ({ male: { kg: [lo, hi] as [number, number], who, from } })
const FB = 'college players', KHL = 'professional players in Russia and the Czech Republic', SOC = 'young professionals in Spain', HOOP = 'adult players', VB = 'Olympic and world championship players', RUG = 'top professionals'
const volley = (m: number, f: number) => ({ male: { kg: [m - 3, m + 3] as [number, number], who: VB, from: ['palao'] as SourceId[] }, female: { kg: [f - 3, f + 3] as [number, number], who: VB, from: ['palao'] as SourceId[] } })

/** The first sports. The rest are in moresports.ts. */
const FIRST_SPORTS: Sport[] = [
  { id: 'football', group: 'team', label: 'Football', stamina: 'repeats', also: ['american football', 'tackle football', 'kicker', 'punter', 'placekicker'], positions: [
    { id: 'qb', group: 'Offense', label: 'Quarterback', job: 'Throw hard, move well and take hits.', needs: { power: 3, strength: 2, speed: 2, size: 1 }, protect: ['shoulders', 'elbows', 'knees'], work: ['rearDelt', 'core', 'lunge', 'vPull'], common: men(80, 90, FB, 'lockie') },
    { id: 'rb', group: 'Offense', label: 'Running back', job: 'Burst through gaps, turn fast and stay on your feet.', needs: { power: 3, speed: 3, strength: 3, size: 2 }, protect: ['hamstrings', 'knees', 'ankles'], work: legs, common: men(87, 100, FB, 'lockie', 'johnson') },
    { id: 'wr', group: 'Offense', label: 'Wide receiver', job: 'Top speed, sharp turns and high catches.', needs: { speed: 3, power: 3, strength: 2, stamina: 1 }, protect: ['hamstrings', 'groin', 'ankles'], work: legs, common: men(78, 88, FB, 'lockie', 'johnson') },
    { id: 'fback', label: 'Fullback', job: 'Lead the way, block and win the short yards.', needs: { strength: 3, power: 3, size: 2, speed: 2 }, protect: ['neck', 'shoulders', 'knees'], work: ['legCurl', 'lunge', 'traps', 'core'], group: 'Offense', like: 'te', common: men(95, 108, 'college tight ends and fullbacks', 'lockie', 'johnson') },
    { id: 'tend', label: 'Tight end', job: 'Block like a lineman and catch like a receiver.', needs: { strength: 3, size: 3, power: 3, speed: 2 }, protect: ['hamstrings', 'knees', 'shoulders'], work: ['legCurl', 'lunge', 'traps', 'core'], group: 'Offense', like: 'te', common: men(95, 108, 'college tight ends and fullbacks', 'lockie', 'johnson') },
    { id: 'tackle', label: 'Offensive tackle', job: 'Quick feet on the edge, and hold off the pass rush.', needs: { strength: 3, size: 3, power: 3, speed: 1 }, protect: ['knees', 'shoulders', 'lower back', 'ankles'], work: ['glute', 'core', 'traps', 'triceps'], group: 'Offense', like: 'ol', common: men(112, 132, 'college linemen', 'lockie', 'johnson') },
    { id: 'guard', label: 'Offensive guard', job: 'Win the push inside, pull and lead the run.', needs: { strength: 3, size: 3, power: 3 }, protect: ['knees', 'shoulders', 'lower back', 'neck'], work: ['traps', 'triceps', 'core', 'glute'], group: 'Offense', like: 'ol', common: men(112, 132, 'college linemen', 'lockie', 'johnson') },
    { id: 'center', label: 'Center', job: 'Snap, then block someone right away.', needs: { strength: 3, size: 3, power: 3 }, protect: ['knees', 'lower back', 'shoulders', 'neck'], work: ['core', 'glute', 'traps', 'triceps'], group: 'Offense', like: 'ol', common: men(112, 132, 'college linemen', 'lockie', 'johnson') },
    { id: 'de', label: 'Defensive end or edge rusher', job: 'Get around the corner fast and set the edge.', needs: { power: 3, strength: 3, speed: 2, size: 2 }, protect: ['hamstrings', 'shoulders', 'knees'], work: ['legCurl', 'glute', 'lunge', 'traps'], group: 'Defense', like: 'dl', common: men(112, 132, 'college linemen', 'lockie', 'johnson') },
    { id: 'dt', label: 'Defensive tackle or nose tackle', job: 'Hold the middle and shed two blockers.', needs: { strength: 3, size: 3, power: 3 }, protect: ['knees', 'shoulders', 'neck', 'lower back'], work: ['traps', 'glute', 'triceps', 'core'], group: 'Defense', like: 'dl', common: men(112, 132, 'college linemen', 'lockie', 'johnson') },
    { id: 'ilb', label: 'Inside linebacker', job: 'Read, fill the gap and tackle.', needs: { strength: 3, power: 3, speed: 2, size: 2 }, protect: ['shoulders', 'neck', 'hamstrings'], work: ['traps', 'legCurl', 'lunge', 'core'], group: 'Defense', like: 'lb', common: men(95, 106, 'college linebackers', 'lockie', 'johnson') },
    { id: 'olb', label: 'Outside linebacker', job: 'Rush, cover and run sideline to sideline.', needs: { power: 3, strength: 3, speed: 3, size: 1 }, protect: ['hamstrings', 'shoulders', 'neck'], work: ['legCurl', 'lunge', 'traps', 'core'], group: 'Defense', like: 'lb', common: men(95, 106, 'college linebackers', 'lockie', 'johnson') },
    { id: 'cb', label: 'Cornerback', job: 'Run backward, turn and match the fastest players.', needs: { speed: 3, power: 3, strength: 2, stamina: 1 }, protect: ['hamstrings', 'groin', 'ankles'], work: legs, group: 'Defense', like: 'db', common: men(78, 87, 'college cornerbacks and safeties', 'lockie', 'johnson') },
    { id: 'safety', label: 'Safety or nickel back', job: 'See the whole field, cover ground and tackle.', needs: { speed: 3, power: 3, strength: 3 }, protect: ['hamstrings', 'shoulders', 'groin'], work: ['legCurl', 'lunge', 'traps', 'core'], group: 'Defense', like: 'db', common: men(78, 87, 'college cornerbacks and safeties', 'lockie', 'johnson') },
    { id: 'kicker', label: 'Kicker', job: 'One fast, clean leg swing, again and again.', needs: { power: 3, strength: 2, speed: 1 }, protect: ['groin', 'hamstrings', 'lower back', 'ankles'], work: ['legCurl', 'lunge', 'glute', 'core'], group: 'Special teams', like: 'k', kicks: true },
    { id: 'punter', label: 'Punter', job: 'Catch, step and kick it high and far.', needs: { power: 3, strength: 2, speed: 1 }, protect: ['hamstrings', 'groin', 'lower back', 'ankles'], work: ['legCurl', 'glute', 'lunge', 'core'], group: 'Special teams', like: 'k', kicks: true },
    { id: 'snapper', label: 'Long snapper', job: 'A fast, straight snap, then block and run.', needs: { strength: 3, power: 3, size: 2, speed: 1 }, protect: ['lower back', 'shoulders', 'neck'], work: ['core', 'triceps', 'glute', 'traps'], group: 'Special teams', like: 'ol' },
    { id: 'returner', label: 'Kick or punt returner', job: 'Catch, cut and hit top speed.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['hamstrings', 'ankles', 'knees'], work: legs, group: 'Special teams', like: 'wr' },
    { id: 'te', old: true, label: 'Tight end or fullback', job: 'Block like a lineman and catch like a receiver.', needs: { strength: 3, size: 3, power: 3, speed: 2 }, protect: ['hamstrings', 'knees', 'shoulders'], work: ['legCurl', 'lunge', 'traps', 'core'], common: men(95, 108, FB, 'lockie', 'johnson') },
    { id: 'ol', old: true, label: 'Offensive line', job: 'Win the push on every play from a low stance.', needs: { strength: 3, size: 3, power: 3, stamina: 1 }, protect: ['knees', 'shoulders', 'lower back', 'neck'], work: ['traps', 'triceps', 'core', 'glute'], common: men(112, 132, FB, 'lockie', 'johnson') },
    { id: 'dl', old: true, label: 'Defensive line', job: 'Explode off the ball, shed blocks and chase.', needs: { strength: 3, power: 3, size: 3, speed: 1 }, protect: ['knees', 'shoulders', 'neck', 'lower back'], work: ['traps', 'glute', 'triceps', 'core'], common: men(112, 132, FB, 'lockie', 'johnson') },
    { id: 'lb', old: true, label: 'Linebacker', job: 'Read, run and hit, in every direction.', needs: { strength: 3, power: 3, speed: 2, size: 2 }, protect: ['shoulders', 'hamstrings', 'neck'], work: ['traps', 'legCurl', 'lunge', 'core'], common: men(95, 106, FB, 'lockie', 'johnson') },
    { id: 'db', old: true, label: 'Cornerback or safety', job: 'Run backward, turn and match the fastest players.', needs: { speed: 3, power: 3, strength: 2, stamina: 1 }, protect: ['hamstrings', 'groin', 'shoulders'], work: legs, common: men(78, 87, FB, 'lockie', 'johnson') },
    { id: 'k', old: true, label: 'Kicker or punter', job: 'One fast, clean leg swing, again and again.', needs: { power: 3, strength: 2, speed: 1 }, protect: ['groin', 'hamstrings', 'lower back', 'ankles'], work: ['legCurl', 'lunge', 'glute', 'core'], kicks: true },
  ] },
  { id: 'basketball', group: 'team', label: 'Basketball', stamina: 'repeats', positions: [
    { id: 'guard', old: true, label: 'Guard', job: 'Quick first step, fast stops and lots of running.', needs: { speed: 3, power: 3, stamina: 2, strength: 2 }, protect: ['ankles', 'knees', 'hamstrings'], work: ['lunge', 'calf', 'legCurl', 'core'], common: men(76, 86, HOOP, 'han') },
    { id: 'forward', old: true, label: 'Forward', job: 'Jump, drive and hold your ground.', needs: { power: 3, strength: 3, speed: 2, size: 2, stamina: 1 }, protect: ['knees', 'ankles', 'shoulders'], work: ['lunge', 'calf', 'glute', 'core'], common: men(84, 94, HOOP, 'han') },
    { id: 'pg', label: 'Point guard', job: 'Bring the ball up, change speed and run the team.', needs: { speed: 3, power: 2, stamina: 3, strength: 2 }, protect: ['ankles', 'knees', 'hamstrings'], work: ['lunge', 'calf', 'legCurl', 'core'], like: 'guard', common: men(76, 86, 'adult guards', 'han') },
    { id: 'sg', label: 'Shooting guard', job: 'Run off screens, stop fast and jump into the shot.', needs: { speed: 3, power: 3, stamina: 2, strength: 2 }, protect: ['ankles', 'knees', 'hamstrings'], work: ['lunge', 'calf', 'legCurl', 'core'], like: 'guard', common: men(76, 86, 'adult guards', 'han') },
    { id: 'sf', label: 'Small forward', job: 'Do a bit of everything: drive, guard and rebound.', needs: { power: 3, speed: 3, strength: 2, stamina: 2 }, protect: ['knees', 'ankles', 'hamstrings'], work: ['lunge', 'calf', 'legCurl', 'core'], like: 'forward', common: men(84, 94, 'adult forwards', 'han') },
    { id: 'pf', label: 'Power forward', job: 'Rebound, screen and hold your ground.', needs: { strength: 3, power: 3, size: 2, speed: 1 }, protect: ['knees', 'ankles', 'lower back'], work: ['lunge', 'glute', 'calf', 'core'], like: 'forward', common: men(84, 94, 'adult forwards', 'han') },
    { id: 'center', label: 'Center', job: 'Hold position under the basket and rebound.', needs: { strength: 3, size: 3, power: 3, stamina: 1 }, protect: ['knees', 'lower back', 'ankles'], work: ['glute', 'core', 'calf', 'traps'], common: men(95, 107, HOOP, 'han') },
  ] },
  { id: 'soccer', group: 'team', label: 'Soccer', stamina: 'repeats', also: ['futsal', 'indoor soccer'], positions: [
    { id: 'gk', label: 'Goalkeeper', job: 'Dive, jump and react in one step.', needs: { power: 3, strength: 2, speed: 2 }, protect: ['shoulders', 'groin', 'knees'], work: ['lunge', 'core', 'rearDelt', 'calf'], common: men(79, 84, SOC, 'vega') },
    { id: 'cb', label: 'Center back', job: 'Win headers and duels, and turn fast.', needs: { strength: 3, power: 3, speed: 2, stamina: 2 }, protect: ['hamstrings', 'groin', 'knees'], work: legs, common: men(76, 80, SOC, 'vega') },
    { id: 'fb', label: 'Full back', job: 'Sprint up and down the side all game.', needs: { stamina: 3, speed: 3, power: 2, strength: 1 }, protect: ['hamstrings', 'groin', 'ankles'], work: legs, common: men(70, 74, SOC, 'vega') },
    { id: 'wb', label: 'Wing back', job: 'Defend and attack on the whole side, all game.', needs: { stamina: 3, speed: 3, power: 2, strength: 1 }, protect: ['hamstrings', 'groin', 'ankles'], work: legs, like: 'fb' },
    { id: 'dm', label: 'Defensive midfielder', job: 'Win the ball in front of the defense and pass it on.', needs: { stamina: 3, strength: 3, speed: 2, power: 2 }, protect: ['groin', 'hamstrings', 'knees'], work: legs, like: 'cm' },
    { id: 'cm', label: 'Central midfielder', job: 'Cover the most ground and win the ball.', needs: { stamina: 3, speed: 2, strength: 2, power: 1 }, protect: ['groin', 'hamstrings', 'ankles'], work: legs, common: men(71, 77, SOC, 'vega') },
    { id: 'am', label: 'Attacking midfielder', job: 'Turn in small spaces, pass and shoot.', needs: { speed: 3, stamina: 3, power: 2, strength: 1 }, protect: ['groin', 'ankles', 'hamstrings'], work: legs, like: 'cm' },
    { id: 'w', label: 'Winger', job: 'Beat people with speed and quick turns.', needs: { speed: 3, power: 3, stamina: 2, strength: 1 }, protect: ['hamstrings', 'ankles', 'groin'], work: legs, common: men(66, 73, SOC, 'vega') },
    { id: 'st', label: 'Striker or forward', job: 'Short sprints, jumps and holding off defenders.', needs: { speed: 3, power: 3, strength: 2, stamina: 2 }, protect: ['hamstrings', 'groin', 'knees'], work: legs, common: men(73, 80, SOC, 'vega') },
  ] },
  { id: 'baseball', group: 'team', label: 'Baseball', stamina: 'repeats', also: ['t-ball', 'tee ball'], positions: [
    { id: 'p', label: 'Pitcher', job: 'Drive off your legs and slow the arm down safely.', needs: { power: 3, strength: 3, stamina: 1 }, protect: ['shoulders', 'elbows', 'lower back'], work: ['rearDelt', 'lunge', 'core', 'legCurl'] },
    { id: 'c', label: 'Catcher', job: 'Squat all game and throw from your knees.', needs: { strength: 3, power: 3, stamina: 1 }, protect: ['knees', 'shoulders', 'lower back'], work: ['lunge', 'rearDelt', 'glute', 'core'] },
    { id: 'if', old: true, label: 'Infielder', job: 'Fast hands, quick side steps and a hard swing.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['shoulders', 'groin', 'hamstrings'], work: ['lunge', 'rearDelt', 'core', 'legCurl'] },
    { id: 'of', old: true, label: 'Outfielder', job: 'Sprint, throw far and hit for power.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['hamstrings', 'shoulders', 'elbows'], work: ['legCurl', 'rearDelt', 'core', 'lunge'] },
    { id: '1b', label: 'First base', job: 'Stretch, scoop and hit for power.', needs: { power: 3, strength: 3, speed: 1 }, protect: ['groin', 'shoulders', 'lower back'], work: ['lunge', 'core', 'glute', 'rearDelt'], like: 'if' },
    { id: '2b', label: 'Second base', job: 'Quick turns, short throws and side steps.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['groin', 'hamstrings', 'shoulders'], work: ['lunge', 'legCurl', 'core', 'rearDelt'], like: 'if' },
    { id: 'ss', label: 'Shortstop', job: 'Range to both sides and a strong throw on the run.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['shoulders', 'groin', 'hamstrings'], work: ['lunge', 'rearDelt', 'legCurl', 'core'], like: 'if' },
    { id: '3b', label: 'Third base', job: 'React in one step and throw across the field.', needs: { power: 3, strength: 2, speed: 2 }, protect: ['shoulders', 'groin', 'elbows'], work: ['rearDelt', 'lunge', 'core', 'legCurl'], like: 'if' },
    { id: 'cf', label: 'Center field', job: 'Cover the most ground and take charge.', needs: { speed: 3, power: 3, strength: 2, stamina: 1 }, protect: ['hamstrings', 'shoulders', 'groin'], work: ['legCurl', 'lunge', 'rearDelt', 'core'], like: 'of' },
    { id: 'lrf', label: 'Left or right field', job: 'Sprint, throw far and hit for power.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['hamstrings', 'shoulders', 'elbows'], work: ['legCurl', 'rearDelt', 'core', 'lunge'], like: 'of' },
    { id: 'dh', label: 'Designated hitter', job: 'Swing hard, then run hard.', needs: { power: 3, strength: 3, speed: 1 }, protect: ['lower back', 'hamstrings', 'wrists'], work: ['core', 'glute', 'legCurl', 'lunge'] },
  ] },
  { id: 'hockey', group: 'team', label: 'Ice hockey', stamina: 'repeats', also: ['hockey', 'roller hockey', 'inline hockey', 'sled hockey', 'bandy', 'broomball'], positions: [
    { id: 'f', old: true, label: 'Forward', job: 'Hard, short shifts with fast starts.', needs: { power: 3, speed: 3, strength: 2, stamina: 2 }, protect: ['groin', 'hamstrings', 'shoulders'], work: ['lunge', 'glute', 'core', 'legCurl'], common: men(85, 93, KHL, 'kutac') },
    { id: 'c', label: 'Center', job: 'Win faceoffs and skate both ways.', needs: { power: 3, speed: 3, stamina: 3, strength: 2 }, protect: ['groin', 'hamstrings', 'wrists'], work: ['lunge', 'glute', 'core', 'legCurl'], like: 'f', common: men(85, 93, 'professional forwards in Russia and the Czech Republic', 'kutac') },
    { id: 'wing', label: 'Left or right wing', job: 'Fast starts, hard shots and battles on the boards.', needs: { power: 3, speed: 3, strength: 2, stamina: 2 }, protect: ['groin', 'shoulders', 'hamstrings'], work: ['lunge', 'glute', 'core', 'legCurl'], like: 'f', common: men(85, 93, 'professional forwards in Russia and the Czech Republic', 'kutac') },
    { id: 'd', label: 'Left or right defense', job: 'Skate backward, win the boards and block.', needs: { strength: 3, power: 3, size: 2, stamina: 2 }, protect: ['groin', 'lower back', 'shoulders'], work: ['lunge', 'glute', 'core', 'traps'], common: men(88, 97, KHL, 'kutac') },
    { id: 'g', label: 'Goalie', job: 'Drop, push and get up, all game.', needs: { power: 3, strength: 2, speed: 2 }, protect: ['groin', 'knees', 'lower back'], work: ['lunge', 'core', 'glute', 'legCurl'] },
  ] },
  { id: 'volleyball', group: 'team', label: 'Volleyball', stamina: 'repeats', also: ['indoor volleyball', 'sitting volleyball'], positions: [
    { id: 's', label: 'Setter', job: 'Quick feet and steady hands overhead.', needs: { speed: 3, power: 2, strength: 2 }, protect: ['shoulders', 'ankles', 'knees'], work: ['rearDelt', 'calf', 'lunge', 'core'], common: volley(85, 67) },
    { id: 'm', label: 'Middle blocker', job: 'Jump for every ball and move sideways fast.', needs: { power: 3, strength: 3, speed: 2, size: 1 }, protect: ['knees', 'ankles', 'shoulders'], work: ['lunge', 'calf', 'glute', 'rearDelt'], common: volley(92, 73) },
    { id: 'o', old: true, label: 'Outside or opposite hitter', job: 'Approach, jump high and hit hard.', needs: { power: 3, strength: 3, stamina: 1 }, protect: ['shoulders', 'knees', 'ankles'], work: ['rearDelt', 'lunge', 'calf', 'core'], common: volley(90, 71) },
    { id: 'oh', label: 'Outside hitter', job: 'Pass, approach and hit from the left, all match.', needs: { power: 3, strength: 2, speed: 2, stamina: 2 }, protect: ['shoulders', 'knees', 'ankles'], work: ['rearDelt', 'lunge', 'calf', 'core'], like: 'o' },
    { id: 'opp', label: 'Opposite hitter', job: 'Hit from the right and block the best hitter.', needs: { power: 3, strength: 3, speed: 1 }, protect: ['shoulders', 'knees', 'ankles'], work: ['rearDelt', 'lunge', 'glute', 'calf'], like: 'o' },
    { id: 'l', label: 'Libero', job: 'Low, fast and always ready.', needs: { speed: 3, power: 2, strength: 1 }, protect: ['knees', 'lower back', 'shoulders'], work: ['lunge', 'core', 'legCurl', 'rearDelt'], common: volley(81, 63) },
    { id: 'ds', label: 'Defensive or serving specialist', job: 'Come in fresh, serve tough and dig everything.', needs: { speed: 3, power: 2, strength: 1 }, protect: ['shoulders', 'knees', 'lower back'], work: ['rearDelt', 'lunge', 'core', 'legCurl'], like: 'l' },
  ] },
  { id: 'rugby', group: 'team', label: 'Rugby', stamina: 'repeats', also: ['rugby union', 'rugby league', 'rugby sevens', 'touch rugby'], positions: [
    { id: 'front', old: true, label: 'Prop, hooker or lock', job: 'Push in the scrum, lift and carry.', needs: { strength: 3, size: 3, power: 3, stamina: 2 }, protect: ['neck', 'shoulders', 'lower back'], work: ['traps', 'glute', 'core', 'legCurl'], common: men(113, 121, RUG, 'bevan') },
    { id: 'back', old: true, label: 'Flanker or number 8', job: 'Tackle, get up and tackle again.', needs: { strength: 3, power: 3, stamina: 3, size: 2 }, protect: ['shoulders', 'neck', 'hamstrings'], work: ['traps', 'legCurl', 'lunge', 'core'], common: men(103, 110, RUG, 'bevan') },
    { id: 'half', old: true, label: 'Scrum half or fly half', job: 'Run all game, pass and kick.', needs: { stamina: 3, speed: 3, power: 2, strength: 2 }, protect: ['groin', 'hamstrings', 'shoulders'], work: legs, common: men(83, 91, RUG, 'bevan') },
    { id: 'wing', old: true, label: 'Center, wing or fullback', job: 'Top speed with hard contact.', needs: { speed: 3, power: 3, strength: 3, size: 1 }, protect: ['hamstrings', 'shoulders', 'ankles'], work: legs, common: men(89, 99, RUG, 'bevan') },
    { id: 'prop', label: 'Prop', job: 'Hold up the scrum, lift and carry.', needs: { strength: 3, size: 3, power: 3, stamina: 1 }, protect: ['neck', 'shoulders', 'lower back'], work: ['traps', 'glute', 'core', 'legCurl'], group: 'Forwards', like: 'front', common: men(113, 121, 'top professional props, hookers and locks', 'bevan') },
    { id: 'hooker', label: 'Hooker', job: 'Strike in the scrum, throw in and tackle.', needs: { strength: 3, power: 3, size: 2, stamina: 2 }, protect: ['neck', 'shoulders', 'lower back'], work: ['traps', 'core', 'glute', 'legCurl'], group: 'Forwards', like: 'front', common: men(113, 121, 'top professional props, hookers and locks', 'bevan') },
    { id: 'lock', label: 'Lock (second row)', job: 'Jump in the lineout and push in the scrum.', needs: { strength: 3, power: 3, size: 3, stamina: 2 }, protect: ['shoulders', 'neck', 'knees'], work: ['glute', 'calf', 'traps', 'core'], group: 'Forwards', like: 'front', common: men(113, 121, 'top professional props, hookers and locks', 'bevan') },
    { id: 'flanker', label: 'Flanker', job: 'Tackle, get up and tackle again.', needs: { stamina: 3, strength: 3, power: 3, speed: 2 }, protect: ['shoulders', 'neck', 'hamstrings'], work: ['traps', 'legCurl', 'lunge', 'core'], group: 'Forwards', like: 'back', common: men(103, 110, 'top professional flankers and number 8s', 'bevan') },
    { id: 'no8', label: 'Number 8', job: 'Control the ball at the back and carry hard.', needs: { strength: 3, power: 3, stamina: 3, size: 2 }, protect: ['shoulders', 'neck', 'hamstrings'], work: ['glute', 'traps', 'legCurl', 'core'], group: 'Forwards', like: 'back', common: men(103, 110, 'top professional flankers and number 8s', 'bevan') },
    { id: 'sh', label: 'Scrum half', job: 'Get to every ruck and pass off the ground.', needs: { stamina: 3, speed: 3, power: 2, strength: 1 }, protect: ['lower back', 'groin', 'hamstrings'], work: legs, group: 'Backs', like: 'half', common: men(83, 91, 'top professional scrum halves and fly halves', 'bevan') },
    { id: 'fh', label: 'Fly half', job: 'Pass, kick and steer the game.', needs: { stamina: 3, speed: 3, power: 2, strength: 2 }, protect: ['groin', 'hamstrings', 'shoulders'], work: legs, group: 'Backs', like: 'half', common: men(83, 91, 'top professional scrum halves and fly halves', 'bevan') },
    { id: 'ctr', label: 'Inside or outside center', job: 'Run hard lines and stop them.', needs: { power: 3, speed: 3, strength: 3, size: 1 }, protect: ['shoulders', 'hamstrings', 'knees'], work: ['legCurl', 'lunge', 'traps', 'core'], group: 'Backs', like: 'wing', common: men(89, 99, 'top professional centers, wings and fullbacks', 'bevan') },
    { id: 'winger', label: 'Wing', job: 'Finish with top speed.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['hamstrings', 'ankles', 'shoulders'], work: legs, group: 'Backs', like: 'wing', common: men(89, 99, 'top professional centers, wings and fullbacks', 'bevan') },
    { id: 'full', label: 'Fullback', job: 'Catch high balls and counter from deep.', needs: { speed: 3, power: 3, stamina: 2, strength: 2 }, protect: ['hamstrings', 'shoulders', 'groin'], work: legs, group: 'Backs', like: 'wing', common: men(89, 99, 'top professional centers, wings and fullbacks', 'bevan') },
    { id: 's7f', label: 'Sevens forward', job: 'Lift, tackle and sprint in open space.', needs: { stamina: 3, speed: 3, power: 3, strength: 2 }, protect: ['shoulders', 'hamstrings', 'knees'], work: ['legCurl', 'lunge', 'traps', 'core'], group: 'Sevens', like: 'back' },
    { id: 's7b', label: 'Sevens back', job: 'Long sprints, again and again.', needs: { speed: 3, stamina: 3, power: 3, strength: 1 }, protect: ['hamstrings', 'groin', 'ankles'], work: legs, group: 'Sevens', like: 'wing' },
  ] },
  { id: 'track', group: 'run', event: 'meet', kinds: true, label: 'Track and field', stamina: 'runs', also: ['track', 'athletics', 'indoor track', 'sprinting', 'hurdles', 'long jump', 'high jump', 'triple jump', 'pole vault', 'shot put', 'discus', 'javelin', 'hammer throw', 'decathlon', 'heptathlon', 'pentathlon', 'race walking', 'relay'], positions: [
    { id: 'sprint', label: 'Sprints (60 to 400 meters) and relays', job: 'Push hard into the ground, very fast.', needs: { speed: 3, power: 3, strength: 3 }, protect: ['hamstrings', 'groin', 'shins'], work: ['legCurl', 'glute', 'calf', 'core'] },
    { id: 'hurdles', label: 'Hurdles', job: 'Sprint, and step over at full speed.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['hamstrings', 'groin', 'ankles'], work: ['legCurl', 'lunge', 'calf', 'core'], like: 'sprint' },
    { id: 'mid', label: 'Middle distance (800 meters)', job: 'Fast from the gun, and still fast at the end.', needs: { stamina: 3, speed: 3, strength: 2, power: 1 }, protect: ['shins', 'hamstrings', 'ankles'], work: ['legCurl', 'calf', 'lunge', 'core'], like: 'distance' },
    { id: 'jump', old: true, label: 'Jumps', job: 'Turn speed into height or distance.', needs: { power: 3, speed: 3, strength: 3 }, protect: ['knees', 'ankles', 'hamstrings'], work: ['lunge', 'calf', 'legCurl', 'core'] },
    { id: 'throw', old: true, label: 'Throws', job: 'Move something heavy, fast, from the ground up.', needs: { strength: 3, power: 3, size: 3 }, protect: ['shoulders', 'lower back', 'elbows'], work: ['glute', 'core', 'triceps', 'rearDelt'] },
    { id: 'distance', label: 'Distance running (mile and longer)', job: 'Hold a pace for a long time with little effort.', needs: { stamina: 3, strength: 2, power: 1 }, protect: ['shins', 'knees', 'hamstrings'], work: ['calf', 'lunge', 'legCurl', 'core'] },
    { id: 'steeple', label: 'Steeplechase', job: 'Run long and clear barriers with tired legs.', needs: { stamina: 3, power: 2, strength: 2 }, protect: ['ankles', 'knees', 'shins'], work: ['calf', 'lunge', 'legCurl', 'core'], like: 'distance' },
    { id: 'walk', label: 'Race walking', job: 'A fast, clean walk for miles.', needs: { stamina: 3, strength: 2 }, protect: ['shins', 'hips', 'hamstrings'], work: ['calf', 'glute', 'legCurl', 'core'] },
    { id: 'hj', label: 'High jump', job: 'Turn a curved run-up into height.', needs: { power: 3, speed: 2, strength: 3 }, protect: ['knees', 'ankles', 'lower back'], work: ['lunge', 'calf', 'legCurl', 'core'], like: 'jump' },
    { id: 'lj', label: 'Long jump or triple jump', job: 'Hit the board at top speed.', needs: { power: 3, speed: 3, strength: 3 }, protect: ['ankles', 'knees', 'hamstrings'], work: ['legCurl', 'calf', 'lunge', 'core'], like: 'jump' },
    { id: 'pv', label: 'Pole vault', job: 'Sprint, plant and swing upside down.', needs: { power: 3, speed: 3, strength: 3 }, protect: ['shoulders', 'hamstrings', 'lower back', 'wrists'], work: ['vPull', 'core', 'legCurl', 'rearDelt'], like: 'jump' },
    { id: 'shot', label: 'Shot put or discus', job: 'Move something heavy, fast, from the ground up.', needs: { strength: 3, power: 3, size: 3 }, protect: ['shoulders', 'lower back', 'elbows'], work: ['glute', 'core', 'triceps', 'rearDelt'], like: 'throw' },
    { id: 'jav', label: 'Javelin', job: 'A fast run-up and a whip of the arm.', needs: { power: 3, speed: 2, strength: 3 }, protect: ['shoulders', 'elbows', 'lower back'], work: ['rearDelt', 'core', 'lunge', 'legCurl'], like: 'throw' },
    { id: 'hammer', label: 'Hammer or weight throw', job: 'Turn, stay low and hold on.', needs: { strength: 3, power: 3, size: 3 }, protect: ['lower back', 'hips', 'knees'], work: ['glute', 'core', 'traps', 'legCurl'], like: 'throw' },
    { id: 'multi', label: 'Decathlon, heptathlon or pentathlon', job: 'Be good at all of it, two days long.', needs: { power: 3, speed: 3, strength: 3, stamina: 2 }, protect: ['hamstrings', 'shoulders', 'ankles'], work: ['legCurl', 'calf', 'rearDelt', 'core'] },
  ] },
  { id: 'swimming', group: 'run', event: 'meet', kinds: true, label: 'Swimming', stamina: 'runs', by: 'swim', also: ['swim', 'swim team', 'open water swimming'], positions: [
    { id: 'short', label: 'Freestyle, sprint events', job: 'Explode off the block and pull hard.', needs: { power: 3, strength: 3, speed: 2, stamina: 1 }, protect: ['shoulders', 'lower back', 'knees'], work: ['rearDelt', 'vPull', 'core', 'triceps'] },
    { id: 'long', label: 'Freestyle, distance events', job: 'Thousands of strokes with a healthy shoulder.', needs: { stamina: 3, strength: 2, power: 1 }, protect: ['shoulders', 'lower back', 'knees'], work: ['rearDelt', 'core', 'vPull', 'legCurl'] },
    { id: 'fly', label: 'Butterfly', job: 'Two arms, two kicks and a strong middle.', needs: { power: 3, strength: 3, stamina: 2 }, protect: ['shoulders', 'lower back', 'knees'], work: ['rearDelt', 'core', 'vPull', 'glute'], like: 'short' },
    { id: 'back', label: 'Backstroke', job: 'Turn, pull and kick under water off the wall.', needs: { power: 3, strength: 2, stamina: 2 }, protect: ['shoulders', 'lower back', 'knees'], work: ['rearDelt', 'vPull', 'core', 'glute'], like: 'short' },
    { id: 'breast', label: 'Breaststroke', job: 'A strong whip kick and good timing.', needs: { power: 3, strength: 3, stamina: 2 }, protect: ['knees', 'groin', 'shoulders'], work: ['lunge', 'glute', 'core', 'rearDelt'], like: 'short' },
    { id: 'im', label: 'Individual medley', job: 'All four strokes in one race.', needs: { stamina: 3, power: 2, strength: 2 }, protect: ['shoulders', 'knees', 'lower back'], work: ['rearDelt', 'core', 'vPull', 'lunge'], like: 'long' },
    { id: 'open', label: 'Open water', job: 'Miles in waves, with a sprint at the end.', needs: { stamina: 3, strength: 2 }, protect: ['shoulders', 'neck', 'lower back'], work: ['rearDelt', 'core', 'vPull', 'legCurl'], like: 'long' },
  ] },
  { id: 'combat', group: 'fight', kinds: true, old: true, label: 'Wrestling, judo or boxing', stamina: 'repeats', classes: true, positions: [
    { id: 'grapple', label: 'Wrestling, judo or jiu-jitsu', job: 'Grip, pull and lift someone who fights back.', needs: { strength: 3, power: 3, stamina: 3 }, protect: ['neck', 'shoulders', 'knees'], work: ['vPull', 'biceps', 'core', 'glute'] },
    { id: 'strike', label: 'Boxing, kickboxing or karate', job: 'Fast hits from the legs, round after round.', needs: { power: 3, speed: 3, stamina: 3, strength: 1 }, protect: ['shoulders', 'elbows', 'neck'], work: ['core', 'rearDelt', 'calf', 'lunge'] },
  ] },
  { id: 'racket', group: 'racket', old: true, label: 'Tennis or other racket sports', stamina: 'repeats', positions: [
    { id: 'player', label: 'Singles or doubles', job: 'Quick side steps and a fast arm, for hours.', needs: { speed: 3, power: 2, stamina: 2, strength: 1 }, protect: ['shoulders', 'elbows', 'lower back', 'ankles'], work: ['rearDelt', 'lunge', 'core', 'calf'] },
  ] },
  { id: 'xc', group: 'run', event: 'race', label: 'Cross-country or road running', stamina: 'runs', also: ['cross country', 'cross-country', 'running', 'marathon', 'half marathon', '5k', '10k', 'trail running', 'ultra running', 'orienteering', 'jogging'], positions: [
    { id: 'run', label: 'Runner', job: 'Hold a fast pace over grass, hills or road.', needs: { stamina: 3, strength: 2, speed: 1, power: 1 }, protect: ['shins', 'knees', 'ankles', 'hamstrings'], work: ['calf', 'lunge', 'legCurl', 'core'] },
  ] },
  { id: 'lacrosse', group: 'team', label: 'Lacrosse', stamina: 'repeats', also: ['lax'], positions: [
    { id: 'a', label: 'Attack', job: 'Dodge, cut and shoot in tight space.', needs: { speed: 3, power: 3, strength: 2, stamina: 2 }, protect: ['hamstrings', 'ankles', 'shoulders'], work: legs },
    { id: 'm', label: 'Midfield', job: 'Run both ways, all game.', needs: { stamina: 3, speed: 3, power: 2, strength: 2 }, protect: ['hamstrings', 'groin', 'knees'], work: legs },
    { id: 'fo', label: 'Faceoff or draw specialist', job: 'Win the ball in one second, from low.', needs: { power: 3, strength: 3, speed: 2 }, protect: ['wrists', 'knees', 'lower back'], work: ['core', 'lunge', 'glute', 'legCurl'], like: 'm' },
    { id: 'dm', label: 'Defensive or long stick midfielder', job: 'Slow down their best runner and start the break.', needs: { speed: 3, stamina: 3, strength: 2, power: 2 }, protect: ['hamstrings', 'groin', 'shoulders'], work: legs, like: 'm' },
    { id: 'd', label: 'Defense', job: 'Move your feet and win the contact.', needs: { strength: 3, speed: 3, power: 2, stamina: 2, size: 1 }, protect: ['hamstrings', 'shoulders', 'lower back'], work: ['legCurl', 'traps', 'lunge', 'core'] },
    { id: 'g', label: 'Goalie', job: 'One fast step and quick hands.', needs: { power: 3, speed: 2, strength: 2 }, protect: ['groin', 'knees', 'shoulders'], work: ['lunge', 'core', 'rearDelt', 'calf'] },
  ] },
  { id: 'fieldhockey', group: 'team', label: 'Field hockey', stamina: 'repeats', positions: [
    { id: 'field', old: true, label: 'Forward, midfield or defense', job: 'Sprint low, stop, turn and hit.', needs: { stamina: 3, speed: 3, power: 2, strength: 2 }, protect: ['hamstrings', 'lower back', 'groin', 'ankles'], work: ['legCurl', 'core', 'lunge', 'calf'] },
    { id: 'fw', label: 'Forward', job: 'Sprint into the circle and shoot in one touch.', needs: { speed: 3, power: 3, stamina: 2, strength: 2 }, protect: ['hamstrings', 'groin', 'lower back'], work: ['legCurl', 'lunge', 'core', 'calf'], like: 'field' },
    { id: 'mf', label: 'Midfielder', job: 'Run both ways and link everything.', needs: { stamina: 3, speed: 2, strength: 2, power: 1 }, protect: ['lower back', 'hamstrings', 'ankles'], work: ['legCurl', 'core', 'lunge', 'calf'], like: 'field' },
    { id: 'df', label: 'Defender', job: 'Stay low, block and hit it clear.', needs: { strength: 3, speed: 3, stamina: 2, power: 2 }, protect: ['lower back', 'groin', 'hamstrings'], work: ['core', 'lunge', 'legCurl', 'glute'], like: 'field' },
    { id: 'gk', label: 'Goalkeeper', job: 'Slide, kick and get up again.', needs: { power: 3, strength: 2, speed: 2 }, protect: ['groin', 'knees', 'lower back'], work: ['lunge', 'core', 'glute', 'legCurl'] },
  ] },
  { id: 'cheer', group: 'move', kinds: true, old: true, label: 'Cheer, gymnastics or dance', stamina: 'repeats', positions: [
    { id: 'fly', label: 'Tumbling, jumps or dance', job: 'Fast, high and landed under control.', needs: { power: 3, strength: 2, speed: 2, stamina: 1 }, protect: ['ankles', 'knees', 'lower back', 'shoulders'], work: ['calf', 'lunge', 'core', 'rearDelt'] },
    { id: 'base', label: 'Base or spotter', job: 'Lift and hold someone safely.', needs: { strength: 3, power: 3, stamina: 1 }, protect: ['shoulders', 'lower back', 'knees'], work: ['triceps', 'core', 'glute', 'rearDelt'] },
  ] },
  { id: 'golf', group: 'racket', event: 'tournament', label: 'Golf', stamina: 'repeats', also: ['golfing', 'disc golf'], positions: [
    { id: 'player', label: 'Golfer', job: 'Turn fast around a steady middle.', needs: { power: 3, strength: 2 }, protect: ['lower back', 'elbows', 'shoulders'], work: ['core', 'glute', 'rearDelt', 'lunge'] },
  ] },
  { id: 'cycling', group: 'run', event: 'race', kinds: true, label: 'Cycling', stamina: 'runs', by: 'bike', also: ['biking', 'mountain biking', 'bmx', 'mtb', 'cyclocross', 'gravel racing', 'track cycling'], positions: [
    { id: 'road', label: 'Road racing or time trial', job: 'Push hard for a long time.', needs: { stamina: 3, strength: 2, power: 1 }, protect: ['knees', 'lower back', 'neck'], work: ['legCurl', 'lunge', 'core', 'rearDelt'] },
    { id: 'xc', label: 'Mountain bike cross-country', job: 'Climb hard, then steer when you are tired.', needs: { stamina: 3, strength: 2, power: 2 }, protect: ['lower back', 'wrists', 'knees'], work: ['legCurl', 'core', 'lunge', 'rearDelt'], like: 'road' },
    { id: 'gravel', label: 'Cyclocross or gravel', job: 'Ride, jump off, run and ride on.', needs: { stamina: 3, power: 2, strength: 2 }, protect: ['lower back', 'ankles', 'knees'], work: ['lunge', 'core', 'legCurl', 'calf'], like: 'road' },
    { id: 'dhill', label: 'Downhill or enduro', job: 'Hold on, stand up and soak up the track.', needs: { strength: 3, power: 3, stamina: 2 }, protect: ['wrists', 'shoulders', 'knees'], work: ['lunge', 'core', 'rearDelt', 'glute'], like: 'track' },
    { id: 'sprint', label: 'Track sprint', job: 'All out, from a standing start.', needs: { power: 3, strength: 3, speed: 3 }, protect: ['knees', 'lower back', 'hips'], work: ['glute', 'legCurl', 'lunge', 'core'], like: 'track' },
    { id: 'bmx', label: 'BMX racing', job: 'Explode from the gate and pump every jump.', needs: { power: 3, strength: 3, speed: 3 }, protect: ['knees', 'wrists', 'shoulders'], work: ['glute', 'lunge', 'legCurl', 'core'], like: 'track' },
    { id: 'free', label: 'BMX freestyle', job: 'Tricks, landings and nerves.', needs: { power: 3, strength: 3 }, protect: ['wrists', 'ankles', 'knees', 'shoulders'], work: ['lunge', 'core', 'calf', 'rearDelt'], like: 'track' },
    { id: 'track', old: true, label: 'BMX or track sprint', job: 'All out from the gate.', needs: { power: 3, strength: 3, speed: 3, stamina: 1 }, protect: ['knees', 'lower back', 'shoulders'], work: ['glute', 'legCurl', 'lunge', 'core'] },
  ] },
  { id: 'rowing', group: 'run', event: 'race', label: 'Rowing or crew', stamina: 'runs', by: 'row', also: ['crew', 'sculling', 'coastal rowing'], positions: [
    { id: 'rower', label: 'Rower, sweep or scull', job: 'Push with the legs and finish with the back.', needs: { stamina: 3, strength: 3, power: 2 }, protect: ['lower back', 'shoulders', 'knees'], work: ['glute', 'core', 'legCurl', 'biceps'] },
    { id: 'cox', label: 'Coxswain', job: 'Steer, call the race and help carry the boat.', needs: { strength: 3, stamina: 1 }, protect: ['lower back', 'neck', 'shoulders'], work: ['core', 'rearDelt', 'glute', 'legCurl'] },
  ] },
  { id: 'snow', group: 'ice', old: true, label: 'Skiing or snowboarding', stamina: 'repeats', positions: [
    { id: 'alpine', label: 'Downhill or freestyle', job: 'Hold a low stance and soak up landings.', needs: { strength: 3, power: 3, stamina: 1 }, protect: ['knees', 'lower back', 'shoulders'], work: ['lunge', 'legCurl', 'core', 'glute'] },
  ] },
  { id: 'waterpolo', group: 'team', label: 'Water polo', stamina: 'repeats', by: 'swim', also: ['polo'], positions: [
    { id: 'field', old: true, label: 'Field player or goalie', job: 'Swim, tread water, wrestle and throw.', needs: { stamina: 3, strength: 3, power: 3 }, protect: ['shoulders', 'groin', 'lower back'], work: ['rearDelt', 'vPull', 'core', 'triceps'] },
    { id: 'gk', label: 'Goalkeeper', job: 'Jump out of the water and stay up.', needs: { power: 3, strength: 3, stamina: 2 }, protect: ['groin', 'shoulders', 'hips'], work: ['lunge', 'rearDelt', 'core', 'glute'], like: 'field' },
    { id: 'cf', label: 'Center forward (hole set)', job: 'Hold your place with someone on your back.', needs: { strength: 3, power: 3, size: 2, stamina: 2 }, protect: ['shoulders', 'lower back', 'groin'], work: ['rearDelt', 'core', 'glute', 'vPull'], like: 'field' },
    { id: 'cd', label: 'Center defender', job: 'Wrestle the center, then swim back first.', needs: { strength: 3, stamina: 3, power: 3 }, protect: ['shoulders', 'groin', 'lower back'], work: ['rearDelt', 'core', 'lunge', 'vPull'], like: 'field' },
    { id: 'driver', label: 'Driver, wing or point', job: 'Swim the most, pass and shoot.', needs: { stamina: 3, speed: 3, power: 3 }, protect: ['shoulders', 'groin', 'elbows'], work: ['rearDelt', 'vPull', 'core', 'triceps'], like: 'field' },
  ] },
  { id: 'triathlon', group: 'run', event: 'race', kinds: true, label: 'Triathlon', stamina: 'runs', also: ['duathlon', 'aquathlon', 'ironman'], positions: [
    { id: 'tri', old: true, label: 'Triathlete', job: 'Swim, ride and run with something left.', needs: { stamina: 3, strength: 2 }, protect: ['shins', 'knees', 'shoulders', 'lower back'], work: ['calf', 'rearDelt', 'lunge', 'core'] },
    { id: 'shorttri', label: 'Sprint or Olympic distance', job: 'Swim, ride and run fast, with quick changes.', needs: { stamina: 3, strength: 2, power: 1 }, protect: ['shins', 'shoulders', 'knees'], work: ['calf', 'rearDelt', 'lunge', 'core'], like: 'tri' },
    { id: 'longtri', label: 'Half or full distance', job: 'Many hours, with something left for the run.', needs: { stamina: 3, strength: 2 }, protect: ['knees', 'lower back', 'shins'], work: ['core', 'calf', 'lunge', 'rearDelt'], like: 'tri' },
    { id: 'duo', label: 'Duathlon or aquathlon', job: 'Two sports, and one of them twice.', needs: { stamina: 3, strength: 2, power: 1 }, protect: ['shins', 'knees', 'hamstrings'], work: ['calf', 'legCurl', 'lunge', 'core'], like: 'tri' },
  ] },
]
const OTHER: Sport[] = [
  { id: 'other', group: 'team', kinds: true, label: 'Another sport', stamina: 'repeats', positions: [
    { id: 'strong', label: 'Strength and contact', job: 'Pushing, lifting or tackling.', needs: { strength: 3, size: 2, power: 2 }, protect: ['shoulders', 'lower back', 'knees'], work: ['traps', 'glute', 'core', 'triceps'] },
    { id: 'fast', label: 'Speed and jumping', job: 'Sprints, jumps and quick turns.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['hamstrings', 'knees', 'ankles'], work: legs },
    { id: 'long', label: 'Going for a long time', job: 'A steady effort that lasts.', needs: { stamina: 3, strength: 2, speed: 1 }, protect: ['knees', 'shins', 'lower back'], work: ['calf', 'lunge', 'legCurl', 'core'] },
    { id: 'arm', label: 'Throwing or hitting', job: 'A fast arm with strong legs under it.', needs: { power: 3, strength: 2, speed: 1 }, protect: ['shoulders', 'elbows', 'lower back'], work: ['rearDelt', 'core', 'lunge', 'legCurl'] },
  ] },
]
export const SPORTS: Sport[] = [...FIRST_SPORTS, ...MORE_SPORTS, ...OTHER]
