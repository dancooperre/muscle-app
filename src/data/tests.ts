import type { SourceKey } from './seasonsources'
import type { Need } from './sports'

/**
 * Tests people already did for their sport, or can do on a field. To add one, add a line here. results.test.ts and season.test.ts check every line.
 */
export type TestId = 'dash40' | 'dash60' | 'sprint20' | 'sprint10' | 'sprint30' | 'm100' | 'm200' | 'm400' | 'm800' | 'mile' | 'm3200' | 'k5' | 'run15' | 'shuttle' | 'ttest' | 'shuttle300' | 'court' | 'lane' | 'lines' | 'first'
  | 'yoyo' | 'bronco' | 'vertical' | 'broad' | 'swim50' | 'swim100' | 'swim500' | 'row500' | 'row2k' | 'bike2k' | 'pullups' | 'pushups' | 'plank' | 'balance' | 'split' | 'rope30'
export type TestUnit = 'sec' | 'time' | 'cm' | 'm' | 'reps'
export interface SportTest {
  id: TestId; label: string; unit: TestUnit; /** smaller is better */ low?: boolean
  need: Extract<Need, 'speed' | 'power' | 'stamina' | 'strength'> | 'control'
  /** in the unit it is saved in */ range: [number, number]
  /** a normal result, in inches and in centimeters for jumps */ eg: string | [string, string]
  how: string
  /** people run it against a clock, so we ask: stopwatch or lasers? */
  timed?: boolean
  /** seconds a stopwatch reads too fast, when a source says so. 0: too long a run for it to matter. Missing: we do not know, so the two are never compared. */
  hand?: number
}
const sprint = (id: TestId, label: string, range: [number, number], eg: string, how: string, hand?: number): SportTest => ({ id, label, unit: 'sec', low: true, need: 'speed', range, eg, how, timed: true, ...(hand === undefined ? {} : { hand }) })
const run = (id: TestId, label: string, range: [number, number], eg: string, how: string): SportTest => ({ id, label, unit: 'time', low: true, need: 'stamina', range, eg, how, timed: true, hand: 0 })
export const TESTS: SportTest[] = [
  sprint('dash40', '40-yard dash', [4, 12], '5.10', 'Start still, sprint 40 yards in a straight line. Take your best of 2 or 3, with full rest.', 0.25),
  sprint('dash60', '60-yard dash', [5.8, 16], '7.60', 'The baseball sprint: 60 yards from a standing start. Best of 2.'),
  sprint('sprint20', '20-yard dash', [2.4, 7], '3.10', 'Sprint 20 yards from a standing start. Softball, lacrosse and many other teams time it.'),
  sprint('sprint10', '10-meter sprint', [1.4, 4], '1.95', 'Your first steps: 10 meters from a standing start. It is so short that you need lasers.'),
  sprint('sprint30', '30-meter sprint', [3.5, 10], '4.80', 'Sprint 30 meters from a standing start. Best of 2 or 3, with full rest.'),
  sprint('m100', '100 meters', [9.5, 30], '13.20', 'Your time from a meet or a time trial on a track.', 0.24),
  sprint('m200', '200 meters', [19, 65], '27.50', 'Half a lap of a normal track, all out.', 0.24),
  sprint('m400', '400 meters', [43, 150], '1:02.50', 'One full lap. Start fast, then hold on.', 0.24),
  run('m800', '800 meters (half mile)', [100, 480], '2:35', 'Two laps of a normal track.'),
  run('mile', 'Mile run', [220, 1500], '7:30', 'Four laps of a normal track, plus about 10 meters. Start at a pace you can hold.'),
  run('m3200', '2 miles (3,200 meters)', [470, 3000], '13:00', 'Eight laps of a normal track.'),
  run('k5', '5K', [750, 4800], '24:30', 'About 3.1 miles, from a race or a flat course. Hills and mud make it slower.'),
  run('run15', '1.5-mile run', [420, 2400], '12:00', 'Six laps of a normal track. Many college teams use it.'),
  sprint('shuttle', '5-10-5 shuttle', [3.7, 10], '4.90', 'Run 5 yards to one side, 10 yards back, then 5 yards to the middle. Touch each line.'),
  sprint('ttest', 'T-test', [7.5, 25], '11.50', 'Four cones in a T: 10 yards forward, 5 to one side, 10 to the other, 5 back to the middle, then backward to the start.'),
  sprint('shuttle300', '300-yard shuttle', [45, 120], '65.00', 'Six times 25 yards out and back, without a stop. It hurts, so do it once.'),
  sprint('court', 'Three-quarter court sprint', [2.6, 7], '3.50', 'From the baseline to the far free throw line: 75 feet.'),
  sprint('lane', 'Lane agility', [8.5, 25], '12.00', 'Once around the lane and back: sprint, side steps, backward run, side steps.'),
  sprint('lines', 'Line drill (down and back)', [22, 60], '32.00', 'Baseline to the near free throw line and back, half court and back, far free throw line and back, far baseline and back. Many high school courts are 10 feet shorter, so only compare runs on the same court.'),
  sprint('first', 'Home to first', [3, 9], '4.60', 'From the hit to the bag, 90 feet. In softball it is 60 feet.'),
  { id: 'yoyo', label: 'Yo-Yo test, level 1', unit: 'm', need: 'stamina', range: [40, 4000], eg: '1200', how: 'Runs of 2 times 20 meters to a beep, with 10 seconds of rest. Write down the meters you ran in total.' },
  run('bronco', 'Bronco', [240, 720], '5:20', 'Run to 20, 40 and 60 meters and back each time. Five times without a stop: 1,200 meters.'),
  { id: 'vertical', label: 'Vertical jump', unit: 'cm', need: 'power', range: [5, 130], eg: ['22', '56'], how: 'Reach up flat-footed next to a wall and mark it. Jump, touch as high as you can, and measure between the marks.' },
  { id: 'broad', label: 'Broad jump', unit: 'cm', need: 'power', range: [40, 400], eg: ['84', '213'], how: 'Jump forward from two feet and land still. Measure from the start line to your heels.' },
  { id: 'swim50', label: '50 yards freestyle', unit: 'sec', low: true, need: 'speed', range: [17, 120], eg: '29.50', how: 'In a 25-yard pool, from the block or the wall. Times in a meter pool are slower.' },
  { id: 'swim100', label: '100 yards freestyle', unit: 'sec', low: true, need: 'speed', range: [39, 240], eg: '1:05.00', how: 'In a 25-yard pool. Times in a meter pool are slower.' },
  { id: 'swim500', label: '500 yards freestyle', unit: 'time', low: true, need: 'stamina', range: [240, 1500], eg: '6:30', how: 'Twenty lengths of a 25-yard pool at an even pace.' },
  { id: 'row500', label: '500 meters on the rowing machine', unit: 'sec', low: true, need: 'speed', range: [70, 240], eg: '1:45.00', how: 'All out from a still start, after a good warm-up.' },
  { id: 'row2k', label: '2,000 meters on the rowing machine', unit: 'time', low: true, need: 'stamina', range: [330, 900], eg: '8:00', how: 'The race distance. Hold an even pace and give the rest in the last 300 meters.' },
  { id: 'bike2k', label: '2-kilometer bike time trial', unit: 'time', low: true, need: 'stamina', range: [120, 600], eg: '3:20', how: 'About 1.2 miles on a flat, closed road, a track or a trainer. Use the same place every time.' },
  { id: 'pullups', label: 'Pull-ups', unit: 'reps', need: 'strength', range: [0, 60], eg: '5', how: 'From straight arms until your chin is over the bar, without swinging. Count only the clean ones. 0 is a fine start.' },
  { id: 'pushups', label: 'Push-ups', unit: 'reps', need: 'strength', range: [0, 150], eg: '15', how: 'Chest close to the floor, body in one line, without a rest. Stop when your form breaks.' },
  { id: 'plank', label: 'Plank hold', unit: 'time', need: 'strength', range: [5, 900], eg: '1:15', how: 'On your forearms with your body in one line. Stop the clock when your hips drop or lift.' },
  { id: 'balance', label: 'One-leg balance, eyes closed', unit: 'time', need: 'control', range: [1, 300], eg: '0:20', how: 'Stand on one leg with your hands on your hips and close your eyes, next to a wall. Stop when your foot moves or the other one touches down. Write down your weaker leg.' },
  { id: 'split', label: 'Split, hips to floor', unit: 'cm', low: true, need: 'control', range: [0, 120], eg: ['8', '20'], how: 'Get really warm first. Slide into a split only as far as it feels good, and have someone measure from your hips to the floor. Never let anyone push you down. 0 means you are on the floor, and there is no need to go further.' },
  { id: 'rope30', label: 'Rope jumps in 30 seconds', unit: 'reps', need: 'speed', range: [5, 250], eg: '60', how: 'Count every time the rope passes under your feet in 30 seconds.' },
]
export const testOf = (id: TestId): SportTest => TESTS.find((t) => t.id === id)!

/** The tests that say most about a sport, first. A position can have its own list. Baseball and softball follow what each one times. */
export const FOR_SPORT: Record<string, TestId[]> = {
  football: ['dash40', 'shuttle', 'vertical', 'broad', 'm100'], soccer: ['sprint10', 'sprint30', 'yoyo', 'mile', 'shuttle', 'dash40'], basketball: ['court', 'lines', 'lane', 'vertical', 'shuttle'],
  baseball: ['dash60', 'first', 'sprint20', 'broad', 'shuttle'], hockey: ['sprint30', 'broad', 'vertical', 'shuttle'], volleyball: ['vertical', 'broad', 'ttest', 'shuttle'], rugby: ['dash40', 'bronco', 'yoyo', 'broad'],
  track: ['m100', 'm200', 'm400', 'm800', 'mile'], 'track:sprint': ['m100', 'm200', 'm400', 'dash40', 'broad'], 'track:jump': ['m100', 'broad', 'vertical', 'dash40'], 'track:throw': ['broad', 'vertical', 'dash40'], 'track:distance': ['m800', 'mile', 'm3200', 'k5', 'm400'],
  xc: ['mile', 'm3200', 'k5', 'm800', 'm400'], swimming: ['swim50', 'swim100', 'swim500', 'broad', 'vertical'], waterpolo: ['swim50', 'swim100', 'vertical'], triathlon: ['swim500', 'k5', 'mile', 'bike2k'],
  lacrosse: ['sprint10', 'sprint30', 'ttest', 'dash40', 'run15', 'shuttle300'], fieldhockey: ['sprint10', 'sprint30', 'yoyo', 'shuttle'], combat: ['broad', 'vertical', 'mile', 'shuttle300'], racket: ['shuttle', 'sprint20', 'vertical', 'mile'],
  'track:walk': ['mile', 'broad'], 'track:multi': ['m100', 'm400', 'broad', 'vertical', 'mile'], 'rowing:cox': ['plank', 'mile'],
  flag: ['dash40', 'shuttle', 'vertical', 'broad'], softball: ['first', 'sprint20', 'broad', 'shuttle', 'vertical'], beach: ['vertical', 'broad', 'ttest', 'shuttle'], handball: ['sprint30', 'broad', 'vertical', 'yoyo'], netball: ['vertical', 'sprint10', 'ttest', 'yoyo'],
  cricket: ['sprint20', 'broad', 'yoyo', 'run15'], ultimate: ['dash40', 'shuttle', 'vertical', 'yoyo'], aussie: ['sprint20', 'vertical', 'yoyo', 'm3200'], gaelic: ['sprint20', 'vertical', 'yoyo', 'mile'], ringette: ['sprint30', 'broad', 'vertical', 'shuttle'], floorball: ['sprint20', 'broad', 'shuttle', 'yoyo'],
  derby: ['sprint20', 'broad', 'shuttle', 'plank'], goalball: ['broad', 'pushups', 'plank'],
  cheerleading: ['vertical', 'broad', 'plank', 'pushups', 'balance'], 'cheerleading:flyer': ['balance', 'split', 'plank', 'vertical'], 'cheerleading:tumble': ['vertical', 'broad', 'sprint20', 'plank', 'pullups'], 'cheerleading:jump': ['vertical', 'split', 'plank', 'mile'],
  stunt: ['vertical', 'broad', 'pushups', 'plank'], 'stunt:top': ['balance', 'split', 'plank', 'vertical'],
  dance: ['vertical', 'balance', 'split', 'plank'], 'dance:break': ['pullups', 'pushups', 'plank', 'vertical'], 'dance:tap': ['vertical', 'balance', 'mile', 'rope30'], 'dance:partner': ['pushups', 'plank', 'broad', 'vertical'], 'dance:hiphop': ['vertical', 'plank', 'pushups', 'mile'],
  gymnastics: ['pullups', 'vertical', 'split', 'plank', 'sprint20'], 'gymnastics:rhythmic': ['balance', 'split', 'vertical', 'plank'], 'gymnastics:tramp': ['vertical', 'broad', 'balance', 'plank'], 'gymnastics:rings': ['pullups', 'pushups', 'plank'], 'gymnastics:acrobase': ['broad', 'pushups', 'pullups', 'plank'],
  figure: ['vertical', 'broad', 'balance', 'split', 'plank'], guard: ['vertical', 'balance', 'plank', 'mile'], jumprope: ['rope30', 'vertical', 'plank', 'mile'],
  diving: ['vertical', 'broad', 'plank', 'pullups'], artswim: ['swim100', 'swim500', 'split', 'vertical'], paddle: ['pullups', 'row500', 'plank', 'run15'], pentathlon: ['mile', 'pullups', 'broad', 'plank'], 'pentathlon:modern': ['mile', 'swim100', 'sprint20', 'pullups'],
  tennis: ['shuttle', 'sprint20', 'vertical', 'mile'], badminton: ['shuttle', 'vertical', 'broad', 'mile'], pickleball: ['shuttle', 'sprint20', 'balance', 'mile'], tabletennis: ['shuttle', 'broad', 'plank'], squash: ['shuttle', 'sprint20', 'vertical', 'yoyo'], bowling: ['balance', 'plank', 'mile'],
  wrestling: ['pullups', 'broad', 'mile', 'shuttle300'], judo: ['pullups', 'broad', 'plank', 'shuttle300'], boxing: ['broad', 'pushups', 'mile', 'shuttle300'], martial: ['vertical', 'broad', 'split', 'balance'], fencing: ['broad', 'shuttle', 'sprint10', 'yoyo'],
  lifting: ['vertical', 'broad', 'pullups'], fitness: ['row500', 'pullups', 'mile', 'broad'], climbing: ['pullups', 'plank', 'vertical', 'broad'],
  alpine: ['vertical', 'broad', 'plank', 'mile'], freeski: ['vertical', 'broad', 'balance', 'plank'], nordic: ['m3200', 'k5', 'pullups', 'vertical'], 'nordic:jump': ['vertical', 'broad', 'balance'], snowboard: ['vertical', 'broad', 'balance', 'plank'], speedskate: ['broad', 'vertical', 'sprint30', 'bike2k'], sliding: ['sprint30', 'dash40', 'broad', 'vertical'], curling: ['plank', 'pushups', 'balance'],
  skate: ['vertical', 'broad', 'balance'], surf: ['pushups', 'balance', 'swim100', 'vertical'], parkour: ['broad', 'vertical', 'pullups', 'sprint20'], horse: ['plank', 'balance', 'mile'], rodeo: ['plank', 'pullups', 'broad', 'sprint20'], motor: ['plank', 'pullups', 'row2k', 'mile'], sailing: ['plank', 'pullups', 'row500'],
  archery: ['plank', 'pushups', 'balance'], shooting: ['plank', 'balance', 'pushups'], fishing: ['plank', 'balance', 'pushups'], esports: ['plank', 'pushups', 'mile'],
  cheer: ['vertical', 'broad', 'sprint20', 'mile'], golf: ['vertical', 'broad'], cycling: ['bike2k', 'vertical'], rowing: ['row2k', 'row500', 'broad'], snow: ['vertical', 'broad', 'mile'], other: ['dash40', 'mile', 'vertical', 'shuttle'],
}

/** `avg`: what a studied group did. `mark`: a time a real organization set. `zone`: healthy for the age, not fast. */
export interface Usual { v: number; kind: 'avg' | 'mark' | 'zone'; who: string; from: SourceKey; /** the group was grown, so under 18 it is only something to look ahead to */ grown?: boolean; /** the study used a stopwatch */ hand?: boolean }
export interface Runner { sport: string; pos: string; /** the numbers come from a position like theirs */ near?: boolean; sex: 'male' | 'female'; age: number; /** the position lives from stamina */ long?: boolean }
type Row = Partial<Record<TestId, number>>
const fb = (dash40: number, shuttle: number, vertical: number, broad: number): Row => ({ dash40, shuttle, vertical, broad })
const line = fb(5.4, 4.97, 58, 235)
const FOOTBALL: Record<string, Row> = { rb: fb(4.99, 4.75, 62, 250), wr: fb(4.81, 4.47, 78, 287), db: fb(4.96, 4.63, 71, 258), lb: fb(4.98, 4.49, 71, 257), ol: line, dl: line }
const soc = (sprint10: number, yoyo: number): Row => ({ sprint10, yoyo })
const SOCCER: Record<string, Row> = { gk: soc(1.9, 1815), fb: soc(1.88, 2276), cb: soc(1.85, 2220), w: soc(1.89, 2229), cm: soc(1.9, 2232), st: soc(1.9, 2236) }
const SOCCER_W: Row = { sprint10: 1.98, sprint30: 4.69, shuttle: 5.04, yoyo: 1628, vertical: 50, broad: 197 }
/** Missouri's 2026 marks to enter a district meet, Class 3. The mile is their 1,600 meters plus 1.6 seconds. */
const TRACK: Record<Runner['sex'], Row> = {
  male: { m100: 11.2, m200: 22.6, m400: 51.03, m800: 119.89, mile: 271.4, m3200: 595.96 },
  female: { m100: 12.81, m200: 26.18, m400: 60.2, m800: 144.89, mile: 326.4, m3200: 721.47 },
}
/** Slow and fast end of the healthy zone for a mile, by age. 16 also stands for 17 and 18. */
const MILE: Record<Runner['sex'], Record<number, [number, number]>> = { male: { 14: [570, 420], 15: [540, 420], 16: [510, 420] }, female: { 14: [660, 510], 15: [630, 480], 16: [600, 480] } }
/** The middle ("BB") motivational times of USA Swimming, in a 25-yard pool. */
const SWIM: Record<Runner['sex'], Record<number, Row>> = {
  male: { 14: { swim50: 27.69, swim100: 60.29, swim500: 358.19 }, 16: { swim50: 26.29, swim100: 57.59, swim500: 342.09 }, 18: { swim50: 25.59, swim100: 55.99, swim500: 337.29 } },
  female: { 14: { swim50: 30.19, swim100: 65.89, swim500: 382.79 }, 16: { swim50: 29.49, swim100: 63.79, swim500: 372.39 }, 18: { swim50: 29.09, swim100: 63.19, swim500: 368.19 } },
}
const RUNNERS = ['xc:run', 'track:distance', 'track:sprint', 'track:jump']
/** A sprinter is not measured by a mile, and a distance runner not by 100 meters. */
const events = (pos: string): TestId[] => (pos === 'sprint' || pos === 'jump' ? ['m100', 'm200', 'm400'] : ['m400', 'm800', 'mile', 'm3200'])

/** Something fair to compare with: the same sport, sex and about the same age. Nothing we could read means no number, never a guess. */
export function usualFor(r: Runner, id: TestId): Usual | undefined {
  const { sport, pos, sex, age } = r, man = sex === 'male', place = r.near ? 'positions like yours' : 'your position', get = (row: Row | undefined, u: Omit<Usual, 'v'>): Usual | undefined => (row?.[id] === undefined ? undefined : { v: row[id], ...u })
  if (age < 14) return undefined
  if (sport === 'football') return man ? get(FOOTBALL[pos], { kind: 'avg', who: `College football players in ${place}, about 20 years old,`, from: 'lockie', grown: true }) : undefined
  if (sport === 'soccer') {
    const u = man ? get(SOCCER[pos], { kind: 'avg', who: `Players of 15 and 16 in ${place} in the top Czech youth league`, from: 'bujnovsky' }) : get(pos === 'gk' ? undefined : SOCCER_W, { kind: 'avg', who: 'Starters of a women\u2019s college team (NCAA Division I)', from: 'soccerwomen', grown: true })
    if (u) return u
  }
  if (sport === 'basketball' && man) {
    const big = pos !== 'guard', who = `${big ? 'Forwards and centers' : 'Guards'} of a men\u2019s college team (NCAA Division I, 10 players tested)`
    return id === 'court' ? { v: big ? 3.35 : 3.11, kind: 'avg', who, from: 'hoops', grown: true } : id === 'lane' ? { v: big ? 10.95 : 10.16, kind: 'avg', who, from: 'hoops', grown: true, hand: true } : undefined
  }
  if (sport === 'lacrosse' && !man && pos !== 'g') { const u = get({ sprint10: 1.9, sprint30: 5, ttest: 12 }, { kind: 'avg', who: 'Players of a women\u2019s college team (NCAA Division II)', from: 'lacrosse', grown: true }); if (u) return u }
  if ((sport === 'baseball' || (sport === 'softball' && pos !== 'rover')) && !man) return get({ sprint20: 3.12, broad: 194 }, { kind: 'avg', who: 'High school softball players, about 15 years old,', from: 'softball' })
  if (sport === 'swimming' && age <= 18) return get(SWIM[sex][age <= 14 ? 14 : age <= 16 ? 16 : 18], { kind: 'mark', who: 'The BB time of USA Swimming for your age', from: 'usaswim' })
  if (RUNNERS.includes(`${sport}:${pos}`) && events(pos).includes(id)) return age <= 30 ? get(TRACK[sex], { kind: 'mark', who: 'A strong high school time: Missouri\u2019s 2026 mark to enter a district meet', from: 'missouri' }) : undefined
  if (id === 'mile' && age <= 18) return { v: MILE[sex][Math.min(age, 16)][r.long ? 1 : 0], kind: 'zone', who: r.long ? 'The fast end of the healthy zone for your age' : 'The healthy zone for your age', from: 'fitnessgram' }
  return undefined
}
