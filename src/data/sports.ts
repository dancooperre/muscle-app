import type { Pattern } from './exercises'

/**
 * Sports and positions: what each one needs, where people get hurt, and what players usually weigh.
 * To add a sport or a position, add it here. sports.test.ts checks every line.
 * Weights are averages from studies of small groups (see SOURCES). They are shown to adults of the same sex only, as "common", never as a goal.
 */
export type Need = 'strength' | 'size' | 'power' | 'speed' | 'stamina'
/** 1 helps, 2 matters, 3 matters most */
export type Weight = 1 | 2 | 3
export type Area = 'hamstrings' | 'groin' | 'knees' | 'ankles' | 'shoulders' | 'elbows' | 'neck' | 'lower back' | 'shins'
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
  /** kicking is their job on the field: a kicking plan with limits, flexibility, and more leg work (lib/kicking.ts) */
  kicks?: true
}
export interface Sport { id: string; label: string; /** one kind of stamina fits a sport better than the other */ stamina: 'runs' | 'repeats'; /** people who play in weight classes */ classes?: boolean; /** how they move when it is not running */ by?: 'swim' | 'bike' | 'row'; /** other words people type for it */ also?: string[]; positions: Position[] }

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
  neck: { label: 'Neck', how: 'Ask your coach to show you safe neck exercises. Never load your neck alone or without being shown how.' },
  'lower back': { label: 'Lower back', how: 'Planks, dead bugs and hinges with light weight and a flat back.' },
  shins: { label: 'Shins', how: 'Calf raises with straight and bent knees. Add running distance slowly.' },
}

const legs: Pattern[] = ['legCurl', 'lunge', 'core', 'calf']
const men = (lo: number, hi: number, who: string, ...from: SourceId[]) => ({ male: { kg: [lo, hi] as [number, number], who, from } })
const FB = 'college players', KHL = 'professional players in Russia and the Czech Republic', SOC = 'young professionals in Spain', HOOP = 'adult players', VB = 'Olympic and world championship players', RUG = 'top professionals'
const volley = (m: number, f: number) => ({ male: { kg: [m - 3, m + 3] as [number, number], who: VB, from: ['palao'] as SourceId[] }, female: { kg: [f - 3, f + 3] as [number, number], who: VB, from: ['palao'] as SourceId[] } })

export const SPORTS: Sport[] = [
  { id: 'football', label: 'Football', stamina: 'repeats', also: ['flag football', 'american football', 'kicker', 'punter', 'placekicker'], positions: [
    { id: 'qb', label: 'Quarterback', job: 'Throw hard, move well and take hits.', needs: { power: 3, strength: 2, speed: 2, size: 1 }, protect: ['shoulders', 'elbows', 'knees'], work: ['rearDelt', 'core', 'lunge', 'vPull'], common: men(80, 90, FB, 'lockie') },
    { id: 'rb', label: 'Running back', job: 'Burst through gaps, turn fast and stay on your feet.', needs: { power: 3, speed: 3, strength: 3, size: 2 }, protect: ['hamstrings', 'knees', 'ankles'], work: legs, common: men(87, 100, FB, 'lockie', 'johnson') },
    { id: 'wr', label: 'Wide receiver', job: 'Top speed, sharp turns and high catches.', needs: { speed: 3, power: 3, strength: 2, stamina: 1 }, protect: ['hamstrings', 'groin', 'ankles'], work: legs, common: men(78, 88, FB, 'lockie', 'johnson') },
    { id: 'te', label: 'Tight end or fullback', job: 'Block like a lineman and catch like a receiver.', needs: { strength: 3, size: 3, power: 3, speed: 2 }, protect: ['hamstrings', 'knees', 'shoulders'], work: ['legCurl', 'lunge', 'traps', 'core'], common: men(95, 108, FB, 'lockie', 'johnson') },
    { id: 'ol', label: 'Offensive line', job: 'Win the push on every play from a low stance.', needs: { strength: 3, size: 3, power: 3, stamina: 1 }, protect: ['knees', 'shoulders', 'lower back', 'neck'], work: ['traps', 'triceps', 'core', 'glute'], common: men(112, 132, FB, 'lockie', 'johnson') },
    { id: 'dl', label: 'Defensive line', job: 'Explode off the ball, shed blocks and chase.', needs: { strength: 3, power: 3, size: 3, speed: 1 }, protect: ['knees', 'shoulders', 'neck', 'lower back'], work: ['traps', 'glute', 'triceps', 'core'], common: men(112, 132, FB, 'lockie', 'johnson') },
    { id: 'lb', label: 'Linebacker', job: 'Read, run and hit, in every direction.', needs: { strength: 3, power: 3, speed: 2, size: 2 }, protect: ['shoulders', 'hamstrings', 'neck'], work: ['traps', 'legCurl', 'lunge', 'core'], common: men(95, 106, FB, 'lockie', 'johnson') },
    { id: 'db', label: 'Cornerback or safety', job: 'Run backward, turn and match the fastest players.', needs: { speed: 3, power: 3, strength: 2, stamina: 1 }, protect: ['hamstrings', 'groin', 'shoulders'], work: legs, common: men(78, 87, FB, 'lockie', 'johnson') },
    { id: 'k', label: 'Kicker or punter', job: 'One fast, clean leg swing, again and again.', needs: { power: 3, strength: 2, speed: 1 }, protect: ['groin', 'hamstrings', 'lower back', 'ankles'], work: ['legCurl', 'lunge', 'glute', 'core'], kicks: true },
  ] },
  { id: 'basketball', label: 'Basketball', stamina: 'repeats', positions: [
    { id: 'guard', label: 'Guard', job: 'Quick first step, fast stops and lots of running.', needs: { speed: 3, power: 3, stamina: 2, strength: 2 }, protect: ['ankles', 'knees', 'hamstrings'], work: ['lunge', 'calf', 'legCurl', 'core'], common: men(76, 86, HOOP, 'han') },
    { id: 'forward', label: 'Forward', job: 'Jump, drive and hold your ground.', needs: { power: 3, strength: 3, speed: 2, size: 2, stamina: 1 }, protect: ['knees', 'ankles', 'shoulders'], work: ['lunge', 'calf', 'glute', 'core'], common: men(84, 94, HOOP, 'han') },
    { id: 'center', label: 'Center', job: 'Hold position under the basket and rebound.', needs: { strength: 3, size: 3, power: 3, stamina: 1 }, protect: ['knees', 'lower back', 'ankles'], work: ['glute', 'core', 'calf', 'traps'], common: men(95, 107, HOOP, 'han') },
  ] },
  { id: 'soccer', label: 'Soccer', stamina: 'repeats', also: ['futsal'], positions: [
    { id: 'gk', label: 'Goalkeeper', job: 'Dive, jump and react in one step.', needs: { power: 3, strength: 2, speed: 2 }, protect: ['shoulders', 'groin', 'knees'], work: ['lunge', 'core', 'rearDelt', 'calf'], common: men(79, 84, SOC, 'vega') },
    { id: 'cb', label: 'Center back', job: 'Win headers and duels, and turn fast.', needs: { strength: 3, power: 3, speed: 2, stamina: 2 }, protect: ['hamstrings', 'groin', 'knees'], work: legs, common: men(76, 80, SOC, 'vega') },
    { id: 'fb', label: 'Full back', job: 'Sprint up and down the side all game.', needs: { stamina: 3, speed: 3, power: 2, strength: 1 }, protect: ['hamstrings', 'groin', 'ankles'], work: legs, common: men(70, 74, SOC, 'vega') },
    { id: 'cm', label: 'Midfielder', job: 'Cover the most ground and win the ball.', needs: { stamina: 3, speed: 2, strength: 2, power: 1 }, protect: ['groin', 'hamstrings', 'ankles'], work: legs, common: men(71, 77, SOC, 'vega') },
    { id: 'w', label: 'Winger', job: 'Beat people with speed and quick turns.', needs: { speed: 3, power: 3, stamina: 2, strength: 1 }, protect: ['hamstrings', 'ankles', 'groin'], work: legs, common: men(66, 73, SOC, 'vega') },
    { id: 'st', label: 'Striker', job: 'Short sprints, jumps and holding off defenders.', needs: { speed: 3, power: 3, strength: 2, stamina: 2 }, protect: ['hamstrings', 'groin', 'knees'], work: legs, common: men(73, 80, SOC, 'vega') },
  ] },
  { id: 'baseball', label: 'Baseball or softball', stamina: 'repeats', also: ['softball', 'baseball', 't-ball'], positions: [
    { id: 'p', label: 'Pitcher', job: 'Drive off your legs and slow the arm down safely.', needs: { power: 3, strength: 3, stamina: 1 }, protect: ['shoulders', 'elbows', 'lower back'], work: ['rearDelt', 'lunge', 'core', 'legCurl'] },
    { id: 'c', label: 'Catcher', job: 'Squat all game and throw from your knees.', needs: { strength: 3, power: 3, stamina: 1 }, protect: ['knees', 'shoulders', 'lower back'], work: ['lunge', 'rearDelt', 'glute', 'core'] },
    { id: 'if', label: 'Infielder', job: 'Fast hands, quick side steps and a hard swing.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['shoulders', 'groin', 'hamstrings'], work: ['lunge', 'rearDelt', 'core', 'legCurl'] },
    { id: 'of', label: 'Outfielder', job: 'Sprint, throw far and hit for power.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['hamstrings', 'shoulders', 'elbows'], work: ['legCurl', 'rearDelt', 'core', 'lunge'] },
  ] },
  { id: 'hockey', label: 'Ice hockey', stamina: 'repeats', also: ['hockey', 'roller hockey', 'inline hockey'], positions: [
    { id: 'f', label: 'Forward', job: 'Hard, short shifts with fast starts.', needs: { power: 3, speed: 3, strength: 2, stamina: 2 }, protect: ['groin', 'hamstrings', 'shoulders'], work: ['lunge', 'glute', 'core', 'legCurl'], common: men(85, 93, KHL, 'kutac') },
    { id: 'd', label: 'Defense', job: 'Skate backward, win the boards and block.', needs: { strength: 3, power: 3, size: 2, stamina: 2 }, protect: ['groin', 'lower back', 'shoulders'], work: ['lunge', 'glute', 'core', 'traps'], common: men(88, 97, KHL, 'kutac') },
    { id: 'g', label: 'Goalie', job: 'Drop, push and get up, all game.', needs: { power: 3, strength: 2, speed: 2 }, protect: ['groin', 'knees', 'lower back'], work: ['lunge', 'core', 'glute', 'legCurl'] },
  ] },
  { id: 'volleyball', label: 'Volleyball', stamina: 'repeats', also: ['beach volleyball'], positions: [
    { id: 's', label: 'Setter', job: 'Quick feet and steady hands overhead.', needs: { speed: 3, power: 2, strength: 2 }, protect: ['shoulders', 'ankles', 'knees'], work: ['rearDelt', 'calf', 'lunge', 'core'], common: volley(85, 67) },
    { id: 'm', label: 'Middle blocker', job: 'Jump for every ball and move sideways fast.', needs: { power: 3, strength: 3, speed: 2, size: 1 }, protect: ['knees', 'ankles', 'shoulders'], work: ['lunge', 'calf', 'glute', 'rearDelt'], common: volley(92, 73) },
    { id: 'o', label: 'Outside or opposite hitter', job: 'Approach, jump high and hit hard.', needs: { power: 3, strength: 3, stamina: 1 }, protect: ['shoulders', 'knees', 'ankles'], work: ['rearDelt', 'lunge', 'calf', 'core'], common: volley(90, 71) },
    { id: 'l', label: 'Libero', job: 'Low, fast and always ready.', needs: { speed: 3, power: 2, strength: 1 }, protect: ['knees', 'lower back', 'shoulders'], work: ['lunge', 'core', 'legCurl', 'rearDelt'], common: volley(81, 63) },
  ] },
  { id: 'rugby', label: 'Rugby', stamina: 'repeats', positions: [
    { id: 'front', label: 'Prop, hooker or lock', job: 'Push in the scrum, lift and carry.', needs: { strength: 3, size: 3, power: 3, stamina: 2 }, protect: ['neck', 'shoulders', 'lower back'], work: ['traps', 'glute', 'core', 'legCurl'], common: men(113, 121, RUG, 'bevan') },
    { id: 'back', label: 'Flanker or number 8', job: 'Tackle, get up and tackle again.', needs: { strength: 3, power: 3, stamina: 3, size: 2 }, protect: ['shoulders', 'neck', 'hamstrings'], work: ['traps', 'legCurl', 'lunge', 'core'], common: men(103, 110, RUG, 'bevan') },
    { id: 'half', label: 'Scrum half or fly half', job: 'Run all game, pass and kick.', needs: { stamina: 3, speed: 3, power: 2, strength: 2 }, protect: ['groin', 'hamstrings', 'shoulders'], work: legs, common: men(83, 91, RUG, 'bevan') },
    { id: 'wing', label: 'Center, wing or fullback', job: 'Top speed with hard contact.', needs: { speed: 3, power: 3, strength: 3, size: 1 }, protect: ['hamstrings', 'shoulders', 'ankles'], work: legs, common: men(89, 99, RUG, 'bevan') },
  ] },
  { id: 'track', label: 'Track and field', stamina: 'runs', also: ['track', 'sprinting', 'hurdles', 'long jump', 'high jump', 'pole vault', 'shot put', 'discus', 'javelin'], positions: [
    { id: 'sprint', label: 'Sprints and hurdles', job: 'Push hard into the ground, very fast.', needs: { speed: 3, power: 3, strength: 3 }, protect: ['hamstrings', 'groin', 'shins'], work: ['legCurl', 'glute', 'calf', 'core'] },
    { id: 'jump', label: 'Jumps', job: 'Turn speed into height or distance.', needs: { power: 3, speed: 3, strength: 3 }, protect: ['knees', 'ankles', 'hamstrings'], work: ['lunge', 'calf', 'legCurl', 'core'] },
    { id: 'throw', label: 'Throws', job: 'Move something heavy, fast, from the ground up.', needs: { strength: 3, power: 3, size: 3 }, protect: ['shoulders', 'lower back', 'elbows'], work: ['glute', 'core', 'triceps', 'rearDelt'] },
    { id: 'distance', label: 'Distance running', job: 'Hold a pace for a long time with little effort.', needs: { stamina: 3, strength: 2, power: 1 }, protect: ['shins', 'knees', 'hamstrings'], work: ['calf', 'lunge', 'legCurl', 'core'] },
  ] },
  { id: 'swimming', label: 'Swimming', stamina: 'runs', by: 'swim', also: ['swim', 'diving'], positions: [
    { id: 'short', label: 'Sprint events', job: 'Explode off the block and pull hard.', needs: { power: 3, strength: 3, speed: 2, stamina: 1 }, protect: ['shoulders', 'lower back', 'knees'], work: ['rearDelt', 'vPull', 'core', 'triceps'] },
    { id: 'long', label: 'Distance events', job: 'Thousands of strokes with a healthy shoulder.', needs: { stamina: 3, strength: 2, power: 1 }, protect: ['shoulders', 'lower back', 'knees'], work: ['rearDelt', 'core', 'vPull', 'legCurl'] },
  ] },
  { id: 'combat', label: 'Wrestling, judo or boxing', stamina: 'repeats', classes: true, also: ['wrestling', 'judo', 'boxing', 'jiu-jitsu', 'jiu jitsu', 'bjj', 'mma', 'karate', 'taekwondo', 'kickboxing', 'muay thai'], positions: [
    { id: 'grapple', label: 'Wrestling, judo or jiu-jitsu', job: 'Grip, pull and lift someone who fights back.', needs: { strength: 3, power: 3, stamina: 3 }, protect: ['neck', 'shoulders', 'knees'], work: ['vPull', 'biceps', 'core', 'glute'] },
    { id: 'strike', label: 'Boxing, kickboxing or karate', job: 'Fast hits from the legs, round after round.', needs: { power: 3, speed: 3, stamina: 3, strength: 1 }, protect: ['shoulders', 'elbows', 'neck'], work: ['core', 'rearDelt', 'calf', 'lunge'] },
  ] },
  { id: 'racket', label: 'Tennis or other racket sports', stamina: 'repeats', also: ['tennis', 'pickleball', 'badminton', 'squash', 'table tennis', 'padel', 'racquetball'], positions: [
    { id: 'player', label: 'Singles or doubles', job: 'Quick side steps and a fast arm, for hours.', needs: { speed: 3, power: 2, stamina: 2, strength: 1 }, protect: ['shoulders', 'elbows', 'lower back', 'ankles'], work: ['rearDelt', 'lunge', 'core', 'calf'] },
  ] },
  { id: 'xc', label: 'Cross-country or road running', stamina: 'runs', also: ['cross country', 'cross-country', 'running', 'marathon', 'half marathon', '5k', '10k', 'trail running', 'jogging'], positions: [
    { id: 'run', label: 'Runner', job: 'Hold a fast pace over grass, hills or road.', needs: { stamina: 3, strength: 2, speed: 1, power: 1 }, protect: ['shins', 'knees', 'ankles', 'hamstrings'], work: ['calf', 'lunge', 'legCurl', 'core'] },
  ] },
  { id: 'lacrosse', label: 'Lacrosse', stamina: 'repeats', also: ['lax'], positions: [
    { id: 'a', label: 'Attack', job: 'Dodge, cut and shoot in tight space.', needs: { speed: 3, power: 3, strength: 2, stamina: 2 }, protect: ['hamstrings', 'ankles', 'shoulders'], work: legs },
    { id: 'm', label: 'Midfield', job: 'Run both ways, all game.', needs: { stamina: 3, speed: 3, power: 2, strength: 2 }, protect: ['hamstrings', 'groin', 'knees'], work: legs },
    { id: 'd', label: 'Defense', job: 'Move your feet and win the contact.', needs: { strength: 3, speed: 3, power: 2, stamina: 2, size: 1 }, protect: ['hamstrings', 'shoulders', 'lower back'], work: ['legCurl', 'traps', 'lunge', 'core'] },
    { id: 'g', label: 'Goalie', job: 'One fast step and quick hands.', needs: { power: 3, speed: 2, strength: 2 }, protect: ['groin', 'knees', 'shoulders'], work: ['lunge', 'core', 'rearDelt', 'calf'] },
  ] },
  { id: 'fieldhockey', label: 'Field hockey', stamina: 'repeats', positions: [
    { id: 'field', label: 'Forward, midfield or defense', job: 'Sprint low, stop, turn and hit.', needs: { stamina: 3, speed: 3, power: 2, strength: 2 }, protect: ['hamstrings', 'lower back', 'groin', 'ankles'], work: ['legCurl', 'core', 'lunge', 'calf'] },
    { id: 'gk', label: 'Goalkeeper', job: 'Slide, kick and get up again.', needs: { power: 3, strength: 2, speed: 2 }, protect: ['groin', 'knees', 'lower back'], work: ['lunge', 'core', 'glute', 'legCurl'] },
  ] },
  { id: 'cheer', label: 'Cheer, gymnastics or dance', stamina: 'repeats', also: ['cheerleading', 'gymnastics', 'dance', 'ballet', 'tumbling', 'acrobatics', 'figure skating'], positions: [
    { id: 'fly', label: 'Tumbling, jumps or dance', job: 'Fast, high and landed under control.', needs: { power: 3, strength: 2, speed: 2, stamina: 1 }, protect: ['ankles', 'knees', 'lower back', 'shoulders'], work: ['calf', 'lunge', 'core', 'rearDelt'] },
    { id: 'base', label: 'Base or spotter', job: 'Lift and hold someone safely.', needs: { strength: 3, power: 3, stamina: 1 }, protect: ['shoulders', 'lower back', 'knees'], work: ['triceps', 'core', 'glute', 'rearDelt'] },
  ] },
  { id: 'golf', label: 'Golf', stamina: 'repeats', also: ['golfing', 'disc golf'], positions: [
    { id: 'player', label: 'Golfer', job: 'Turn fast around a steady middle.', needs: { power: 3, strength: 2 }, protect: ['lower back', 'elbows', 'shoulders'], work: ['core', 'glute', 'rearDelt', 'lunge'] },
  ] },
  { id: 'cycling', label: 'Cycling', stamina: 'runs', by: 'bike', also: ['biking', 'mountain biking', 'bmx', 'mtb'], positions: [
    { id: 'road', label: 'Road or mountain bike', job: 'Push hard for a long time.', needs: { stamina: 3, strength: 2, power: 1 }, protect: ['knees', 'lower back', 'neck'], work: ['legCurl', 'lunge', 'core', 'rearDelt'] },
    { id: 'track', label: 'BMX or track sprint', job: 'All out from the gate.', needs: { power: 3, strength: 3, speed: 3, stamina: 1 }, protect: ['knees', 'lower back', 'shoulders'], work: ['glute', 'legCurl', 'lunge', 'core'] },
  ] },
  { id: 'rowing', label: 'Rowing or crew', stamina: 'runs', by: 'row', also: ['crew', 'kayaking', 'canoeing', 'paddling'], positions: [
    { id: 'rower', label: 'Rower', job: 'Push with the legs and finish with the back.', needs: { stamina: 3, strength: 3, power: 2 }, protect: ['lower back', 'shoulders', 'knees'], work: ['glute', 'core', 'legCurl', 'biceps'] },
  ] },
  { id: 'snow', label: 'Skiing or snowboarding', stamina: 'repeats', also: ['ski', 'skiing', 'snowboarding', 'snowboard', 'skateboarding', 'surfing'], positions: [
    { id: 'alpine', label: 'Downhill or freestyle', job: 'Hold a low stance and soak up landings.', needs: { strength: 3, power: 3, stamina: 1 }, protect: ['knees', 'lower back', 'shoulders'], work: ['lunge', 'legCurl', 'core', 'glute'] },
  ] },
  { id: 'waterpolo', label: 'Water polo', stamina: 'repeats', by: 'swim', also: ['polo'], positions: [
    { id: 'field', label: 'Field player or goalie', job: 'Swim, tread water, wrestle and throw.', needs: { stamina: 3, strength: 3, power: 3 }, protect: ['shoulders', 'groin', 'lower back'], work: ['rearDelt', 'vPull', 'core', 'triceps'] },
  ] },
  { id: 'triathlon', label: 'Triathlon', stamina: 'runs', also: ['duathlon', 'ironman'], positions: [
    { id: 'tri', label: 'Triathlete', job: 'Swim, ride and run with something left.', needs: { stamina: 3, strength: 2 }, protect: ['shins', 'knees', 'shoulders', 'lower back'], work: ['calf', 'rearDelt', 'lunge', 'core'] },
  ] },
  { id: 'other', label: 'Another sport', stamina: 'repeats', positions: [
    { id: 'strong', label: 'Strength and contact', job: 'Pushing, lifting or tackling.', needs: { strength: 3, size: 2, power: 2 }, protect: ['shoulders', 'lower back', 'knees'], work: ['traps', 'glute', 'core', 'triceps'] },
    { id: 'fast', label: 'Speed and jumping', job: 'Sprints, jumps and quick turns.', needs: { speed: 3, power: 3, strength: 2 }, protect: ['hamstrings', 'knees', 'ankles'], work: legs },
    { id: 'long', label: 'Going for a long time', job: 'A steady effort that lasts.', needs: { stamina: 3, strength: 2, speed: 1 }, protect: ['knees', 'shins', 'lower back'], work: ['calf', 'lunge', 'legCurl', 'core'] },
    { id: 'arm', label: 'Throwing or hitting', job: 'A fast arm with strong legs under it.', needs: { power: 3, strength: 2, speed: 1 }, protect: ['shoulders', 'elbows', 'lower back'], work: ['rearDelt', 'core', 'lunge', 'legCurl'] },
  ] },
]
