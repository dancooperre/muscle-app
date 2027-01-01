import type { Pattern } from './exercises'
import type { Area, Need, Position, Sport, Weight } from './sports'

/**
 * Every sport after the first ones (Dan, December 31, 2026: "we're trying to include everyone and not single out specific groups of people",
 * "make sure you get every single position"). Checked against the lists of high school, college, Olympic and Paralympic sports (Credits).
 * No study of enough players was found for these, so none has a common weight. What each one needs is common coaching knowledge.
 */
const KEY: Record<string, Need> = { s: 'strength', z: 'size', p: 'power', v: 'speed', t: 'stamina' }
/** "p3 s2" is power 3, strength 2. */
const p = (id: string, label: string, job: string, needs: string, protect: Area[], work: Pattern[], o: Partial<Position> = {}): Position => ({
  id, label, job, needs: Object.fromEntries(needs.split(' ').map((x) => [KEY[x[0]], Number(x[1]) as Weight])), protect, work, ...o,
})
const legs: Pattern[] = ['legCurl', 'lunge', 'core', 'calf'], arms: Pattern[] = ['rearDelt', 'core', 'lunge', 'legCurl'], pull: Pattern[] = ['vPull', 'rearDelt', 'core', 'biceps'], steady: Pattern[] = ['core', 'rearDelt', 'glute', 'lunge'], land: Pattern[] = ['calf', 'lunge', 'core', 'glute']
const bends = { bends: true } as const, hands = { hands: true } as const, both = { bends: true, hands: true } as const, grips = { grips: true } as const

export const MORE_SPORTS: Sport[] = [
  // ---- team sports ----
  { id: 'flag', group: 'team', label: 'Flag football', stamina: 'repeats', also: ['flag', '7 on 7', '7v7 football'], positions: [
    p('qb', 'Quarterback', 'Throw on the move and read the field.', 'p3 v2 s2', ['shoulders', 'elbows', 'hamstrings'], arms, { group: 'Offense' }),
    p('c', 'Center', 'Snap it, then run a route.', 'v3 p3 s2', ['hamstrings', 'lower back', 'ankles'], legs, { group: 'Offense' }),
    p('wr', 'Receiver', 'Top speed, sharp turns and high catches.', 'v3 p3 s2 t1', ['hamstrings', 'groin', 'ankles'], legs, { group: 'Offense' }),
    p('rb', 'Running back', 'Cut, spin and keep your flags.', 'v3 p3 s2', ['ankles', 'hamstrings', 'knees'], legs, { group: 'Offense' }),
    p('rush', 'Rusher', 'Sprint at the quarterback the moment the ball is snapped.', 'v3 p3 s1', ['hamstrings', 'groin', 'shoulders'], legs, { group: 'Defense' }),
    p('db', 'Cornerback', 'Mirror a receiver and pull the flag.', 'v3 p3 s2', ['hamstrings', 'groin', 'knees'], legs, { group: 'Defense' }),
    p('lb', 'Linebacker or middle defender', 'Stop the short runs and passes.', 'v3 p2 s2', ['groin', 'hamstrings', 'ankles'], legs, { group: 'Defense' }),
    p('s', 'Safety', 'Last one back: see it early and close fast.', 'v3 p3 s1', ['hamstrings', 'groin', 'ankles'], legs, { group: 'Defense' }),
  ] },
  { id: 'softball', group: 'team', label: 'Softball', stamina: 'repeats', also: ['fastpitch', 'fast pitch', 'fastpitch softball', 'slowpitch', 'slow pitch'], positions: [
    p('p', 'Pitcher', 'Drive off your legs and whip the arm around, all weekend.', 'p3 s3 t1', ['shoulders', 'hips', 'lower back', 'elbows'], ['glute', 'rearDelt', 'core', 'lunge']),
    p('c', 'Catcher', 'Squat all game, block and throw from your knees.', 's3 p3 t1', ['knees', 'shoulders', 'lower back'], ['lunge', 'rearDelt', 'glute', 'core']),
    p('1b', 'First base', 'Stretch, scoop and charge the bunt.', 'p3 s2 v2', ['groin', 'shoulders', 'lower back'], ['lunge', 'core', 'glute', 'rearDelt']),
    p('2b', 'Second base', 'Quick feet, quick hands and quick turns.', 'v3 p2 s2', ['groin', 'hamstrings', 'shoulders'], ['lunge', 'legCurl', 'core', 'rearDelt']),
    p('ss', 'Shortstop', 'Range to both sides and a strong throw on the run.', 'v3 p3 s2', ['shoulders', 'groin', 'hamstrings'], ['lunge', 'rearDelt', 'legCurl', 'core']),
    p('3b', 'Third base', 'The hot corner: react in one step.', 'p3 v2 s2', ['shoulders', 'groin', 'elbows'], ['rearDelt', 'lunge', 'core', 'legCurl']),
    p('cf', 'Center field', 'Cover the most ground and take charge.', 'v3 p3 s2', ['hamstrings', 'shoulders', 'groin'], ['legCurl', 'lunge', 'rearDelt', 'core']),
    p('lrf', 'Left or right field', 'Sprint, throw home and hit for power.', 'v3 p3 s2', ['hamstrings', 'shoulders', 'ankles'], ['legCurl', 'rearDelt', 'core', 'lunge']),
    p('rover', 'Short fielder (slow pitch)', 'The tenth player: cover the gaps.', 'v3 p2 s1', ['hamstrings', 'shoulders', 'ankles'], ['legCurl', 'lunge', 'rearDelt', 'core']),
    p('dp', 'Designated player or flex', 'Swing hard, then run hard.', 'p3 s3 v2', ['lower back', 'hamstrings', 'wrists'], ['core', 'glute', 'legCurl', 'lunge']),
    p('slap', 'Slapper or pinch runner', 'Hit on the run and beat the throw.', 'v3 p3 s1', ['hamstrings', 'ankles', 'groin'], legs),
  ] },
  { id: 'beach', group: 'team', label: 'Beach volleyball', stamina: 'repeats', event: 'match', leaps: true, also: ['sand volleyball', 'beach volleyball'], positions: [
    p('block', 'Blocker', 'Jump from sand, block and pull back to dig.', 'p3 s3 v2 t2', ['shoulders', 'knees', 'lower back'], ['lunge', 'calf', 'rearDelt', 'glute']),
    p('def', 'Defender', 'Chase everything and hit after it.', 'v3 p3 t2 s2', ['shoulders', 'hamstrings', 'knees'], ['lunge', 'legCurl', 'rearDelt', 'core']),
    p('split', 'Split blocker', 'Do both jobs, every other rally.', 'p3 v3 t2 s2', ['shoulders', 'knees', 'ankles'], ['lunge', 'rearDelt', 'calf', 'core']),
  ] },
  { id: 'handball', group: 'team', label: 'Team handball', stamina: 'repeats', also: ['handball', 'beach handball'], positions: [
    p('gk', 'Goalkeeper', 'Kick, reach and react.', 'p3 v2 s2', ['groin', 'shoulders', 'elbows'], ['lunge', 'core', 'rearDelt', 'glute']),
    p('w', 'Left or right wing', 'Sprint the side and jump in from a tight angle.', 'v3 p3 t2 s1', ['ankles', 'knees', 'shoulders'], ['lunge', 'calf', 'legCurl', 'rearDelt']),
    p('back', 'Left or right back', 'Jump and throw hard over the block.', 'p3 s3 v2 z1', ['shoulders', 'knees', 'elbows'], ['rearDelt', 'lunge', 'core', 'legCurl']),
    p('cb', 'Center back (playmaker)', 'Steer the attack with quick turns.', 'v3 p3 s2 t2', ['shoulders', 'ankles', 'knees'], ['lunge', 'rearDelt', 'core', 'calf']),
    p('pivot', 'Pivot (line player)', 'Hold your place with contact from all sides.', 's3 z2 p3', ['shoulders', 'knees', 'lower back'], ['glute', 'core', 'traps', 'lunge']),
  ] },
  { id: 'netball', group: 'team', label: 'Netball', stamina: 'repeats', leaps: true, positions: [
    p('gs', 'Goal shooter', 'Hold your spot, catch high and shoot.', 'p3 s3 v1', ['knees', 'ankles', 'shoulders'], land),
    p('ga', 'Goal attack', 'Move, feed and shoot.', 'v3 p3 t2 s2', ['knees', 'ankles', 'hamstrings'], ['lunge', 'calf', 'legCurl', 'core']),
    p('wa', 'Wing attack', 'Sharp cuts and quick passes into the circle.', 'v3 t3 p2', ['ankles', 'knees', 'hamstrings'], legs),
    p('c', 'Center', 'Run the whole court, all game.', 't3 v3 p2 s1', ['ankles', 'knees', 'shins'], legs),
    p('wd', 'Wing defense', 'Stay close and cut off the pass.', 'v3 t2 p2 s1', ['ankles', 'groin', 'knees'], legs),
    p('gd', 'Goal defense', 'Mark, jump and start the attack.', 'p3 v3 s2 t2', ['knees', 'ankles', 'hamstrings'], ['lunge', 'calf', 'legCurl', 'core']),
    p('gk', 'Goal keeper', 'Jump for every rebound and block the shot.', 'p3 s3 v1', ['knees', 'ankles', 'lower back'], land),
  ] },
  { id: 'cricket', group: 'team', label: 'Cricket', stamina: 'repeats', event: 'match', positions: [
    p('fast', 'Fast or medium bowler', 'A fast run-up and a hard front leg, over after over.', 'p3 s3 v2 t2', ['lower back', 'shoulders', 'hamstrings', 'ankles'], ['core', 'legCurl', 'rearDelt', 'calf']),
    p('spin', 'Spin bowler', 'Turn your body around a strong front leg.', 'p2 s3 t1', ['shoulders', 'fingers', 'groin'], ['rearDelt', 'core', 'lunge', 'glute']),
    p('bat', 'Batter', 'Fast hands, and sprints between the wickets.', 'p3 v3 s2 t1', ['hamstrings', 'lower back', 'wrists'], ['legCurl', 'core', 'lunge', 'rearDelt']),
    p('wk', 'Wicketkeeper', 'Squat for every ball and dive.', 'p3 s2 t2 v2', ['knees', 'groin', 'fingers'], ['lunge', 'glute', 'core', 'rearDelt']),
    p('all', 'All-rounder', 'Bowl, bat and field.', 'p3 s3 v2 t2', ['lower back', 'shoulders', 'hamstrings'], ['core', 'legCurl', 'rearDelt', 'lunge']),
  ] },
  { id: 'ultimate', group: 'team', label: 'Ultimate frisbee', stamina: 'repeats', also: ['ultimate', 'frisbee', 'beach ultimate'], positions: [
    p('handler', 'Handler', 'Throw around the mark and reset the disc.', 'v3 t2 p2 s2', ['shoulders', 'groin', 'ankles'], ['lunge', 'core', 'rearDelt', 'legCurl']),
    p('cutter', 'Cutter', 'Sprint, stop, turn and jump for it.', 'v3 p3 t3 s1', ['hamstrings', 'ankles', 'knees'], legs),
  ] },
  { id: 'aussie', group: 'team', label: 'Australian football', stamina: 'repeats', also: ['afl', 'aussie rules', 'footy'], positions: [
    p('ruck', 'Ruck', 'Jump and wrestle for every tap.', 'p3 s3 z2 t3', ['knees', 'shoulders', 'lower back'], ['glute', 'calf', 'core', 'traps']),
    p('mid', 'Midfielder or wing', 'Run miles and win the ball.', 't3 v3 p2 s2', ['hamstrings', 'groin', 'shins'], legs),
    p('fwd', 'Forward', 'Lead, jump, mark and kick.', 'v3 p3 s2', ['hamstrings', 'knees', 'groin'], legs),
    p('def', 'Defender', 'Spoil, turn and run it out.', 'v3 p3 s3 t2', ['hamstrings', 'shoulders', 'groin'], legs),
  ] },
  { id: 'gaelic', group: 'team', label: 'Gaelic football, hurling or camogie', stamina: 'repeats', event: 'match', also: ['gaelic football', 'hurling', 'camogie', 'gaa', 'shinty'], positions: [
    p('gk', 'Goalkeeper', 'Stop it, then start the attack.', 'p3 v2 s2', ['groin', 'shoulders', 'hamstrings'], ['lunge', 'core', 'rearDelt', 'legCurl']),
    p('back', 'Full back or half back', 'Win the duel and carry it out.', 's3 v3 p2 t2', ['hamstrings', 'groin', 'shoulders'], legs),
    p('mid', 'Midfielder', 'Jump for the kickout and run both ways.', 't3 p3 v2 s2', ['hamstrings', 'groin', 'ankles'], legs),
    p('fwd', 'Half forward or full forward', 'Lose your marker and score.', 'v3 p3 t2 s1', ['hamstrings', 'groin', 'knees'], legs),
  ] },
  { id: 'ringette', group: 'team', label: 'Ringette', stamina: 'repeats', positions: [
    p('c', 'Center', 'Skate both ways and set up plays.', 'v3 p3 t3 s2', ['groin', 'hamstrings', 'lower back'], ['lunge', 'glute', 'core', 'legCurl']),
    p('f', 'Forward', 'Fast starts, quick turns and hard shots.', 'v3 p3 s2 t2', ['groin', 'hamstrings', 'shoulders'], ['lunge', 'glute', 'core', 'legCurl']),
    p('d', 'Defense', 'Skate backward and check the stick.', 'p3 v3 s2 t2', ['groin', 'lower back', 'knees'], ['lunge', 'glute', 'core', 'legCurl']),
    p('g', 'Goalie', 'Drop, push and get up, all game.', 'p3 s2 v2', ['groin', 'hips', 'knees'], ['lunge', 'core', 'glute', 'legCurl']),
  ] },
  { id: 'floorball', group: 'team', label: 'Floorball or floor hockey', stamina: 'repeats', also: ['floorball', 'floor hockey', 'street hockey', 'ball hockey'], positions: [
    p('f', 'Forward', 'Short, hard shifts with quick turns.', 'v3 p3 t2 s1', ['ankles', 'groin', 'knees'], legs),
    p('d', 'Defender', 'Block, pass and stay low.', 'v3 s2 p2 t2', ['groin', 'lower back', 'knees'], legs),
    p('g', 'Goalie', 'On your knees, moving sideways fast.', 'p3 s2 v2', ['knees', 'groin', 'hips'], ['lunge', 'glute', 'core', 'legCurl']),
  ] },
  { id: 'derby', group: 'team', label: 'Roller derby', stamina: 'repeats', also: ['roller skating'], positions: [
    p('jam', 'Jammer', 'Sprint, dodge and push through the pack.', 'v3 p3 t2 s2', ['knees', 'groin', 'ankles'], ['lunge', 'glute', 'core', 'legCurl']),
    p('block', 'Blocker', 'Stay low, hold the wall and hit.', 's3 p3 t2 z1', ['knees', 'shoulders', 'groin'], ['glute', 'lunge', 'core', 'traps']),
    p('pivot', 'Pivot', 'Lead the pack, and take over as jammer.', 's3 p3 v2 t2', ['knees', 'groin', 'shoulders'], ['lunge', 'glute', 'core', 'legCurl']),
  ] },
  { id: 'goalball', group: 'team', label: 'Goalball', stamina: 'repeats', positions: [
    p('center', 'Center', 'Listen, dive both ways and get up again.', 'p3 s2 t2', ['shoulders', 'hips', 'lower back'], ['core', 'rearDelt', 'lunge', 'glute']),
    p('wing', 'Left or right wing', 'Dive, stand up and throw hard.', 'p3 s3 t1', ['shoulders', 'hips', 'knees'], ['rearDelt', 'lunge', 'core', 'glute']),
  ] },

  // ---- dance, cheer, gymnastics, skating ----
  { id: 'cheerleading', group: 'move', label: 'Cheer', stamina: 'repeats', event: 'competition', leaps: true, looks: true, also: ['cheer', 'cheerleading', 'competitive cheer', 'all-star cheer', 'all star cheer', 'sideline cheer', 'competitive spirit', 'spirit squad', 'coed cheer', 'unified cheer'], positions: [
    p('flyer', 'Flyer (top)', 'Stay tight, balance on one leg and land soft.', 's3 p3 t1', ['ankles', 'lower back', 'hips', 'knees'], ['core', 'glute', 'calf', 'lunge'], bends),
    p('main', 'Main base', 'Lift from your legs, under the flyer.', 's3 p3 t2', ['shoulders', 'wrists', 'lower back'], ['core', 'glute', 'triceps', 'rearDelt'], hands),
    p('side', 'Side base', 'Lift, hold steady and catch every time.', 's3 p3 t2', ['wrists', 'shoulders', 'lower back'], ['triceps', 'glute', 'core', 'rearDelt'], hands),
    p('back', 'Back spot', 'Lift the ankles, count, and catch head and shoulders.', 's3 p2 t1', ['shoulders', 'lower back', 'wrists'], ['rearDelt', 'triceps', 'core', 'glute']),
    p('front', 'Front spot', 'Steady the stunt from the front and help it go up.', 's3 p2 t1', ['wrists', 'shoulders', 'lower back'], ['triceps', 'core', 'glute', 'rearDelt'], hands),
    p('tumble', 'Tumbler', 'Fast, high passes, landed under control.', 'p3 s3 v2', ['wrists', 'ankles', 'elbows', 'knees'], ['calf', 'core', 'rearDelt', 'lunge'], both),
    p('jump', 'Jumps, dance and sideline', 'High jumps, sharp arms and a big voice, all game.', 'p3 t2 s2', ['hips', 'shins', 'ankles', 'hamstrings'], ['calf', 'core', 'lunge', 'legCurl'], bends),
  ] },
  { id: 'stunt', group: 'move', label: 'Stunt or acrobatics and tumbling', stamina: 'repeats', event: 'meet', leaps: true, looks: true, also: ['stunt', 'acrobatics and tumbling', 'acro and tumbling'], positions: [
    p('top', 'Top (flyer)', 'Stay tight, flip and land on hands or shoulders.', 's3 p3', ['ankles', 'lower back', 'hips', 'knees'], ['core', 'glute', 'calf', 'lunge'], both),
    p('base', 'Base', 'Lift, throw and catch someone safely.', 's3 p3 t1', ['shoulders', 'wrists', 'lower back'], ['triceps', 'glute', 'core', 'rearDelt'], hands),
    p('spot', 'Back spot', 'Lift, count and catch.', 's3 p2 t1', ['shoulders', 'lower back', 'wrists'], ['rearDelt', 'triceps', 'core', 'glute']),
    p('tumble', 'Tumbler', 'Fast, high passes, landed under control.', 'p3 s3 v2', ['wrists', 'ankles', 'elbows', 'knees'], ['calf', 'core', 'rearDelt', 'lunge'], both),
  ] },
  { id: 'dance', group: 'move', label: 'Dance', stamina: 'repeats', event: 'show', kinds: true, leaps: true, looks: true, also: ['dance', 'dancing', 'dance team', 'competitive dance', 'ballet', 'jazz dance', 'hip hop', 'hip-hop', 'tap', 'tap dance', 'breaking', 'breakdancing', 'irish dance', 'ballroom', 'dancesport', 'drill team', 'step team', 'stepping', 'pom', 'poms', 'high kick', 'lyrical', 'contemporary', 'folklorico', 'salsa', 'majorette dance'], positions: [
    p('ballet', 'Ballet', 'Long lines, soft landings and strong feet.', 's3 p3 t2', ['ankles', 'shins', 'hips', 'lower back'], ['calf', 'glute', 'core', 'legCurl'], bends),
    p('pointe', 'Ballet on pointe', 'All your weight on your toes, with full control.', 's3 p2 t2', ['ankles', 'shins', 'hips', 'knees'], ['calf', 'glute', 'core', 'lunge'], bends),
    p('contemp', 'Contemporary, modern or lyrical', 'Fall, roll and get up, with a big range.', 's3 p2 t2', ['knees', 'lower back', 'hips', 'shoulders'], ['core', 'glute', 'lunge', 'rearDelt'], bends),
    p('jazz', 'Jazz or musical theater', 'Leaps, kicks and turns, and sing after it.', 'p3 s2 t2', ['hips', 'hamstrings', 'ankles', 'knees'], ['legCurl', 'calf', 'glute', 'core'], bends),
    p('hiphop', 'Hip hop', 'Low, sharp and strong for the whole song.', 'p3 t2 s2', ['knees', 'ankles', 'lower back'], ['lunge', 'calf', 'core', 'glute']),
    p('break', 'Breaking', 'Spins, freezes and power moves on your hands.', 's3 p3 t2', ['wrists', 'shoulders', 'neck', 'elbows'], ['core', 'rearDelt', 'triceps', 'vPull'], hands),
    p('tap', 'Tap, clogging or Irish dance', 'Thousands of quick steps on hard floors.', 't3 p3 s2', ['shins', 'ankles', 'knees'], ['calf', 'lunge', 'glute', 'core']),
    p('team', 'Dance team, pom or jazz team', 'Sharp and together, from the first count to the last.', 'p3 t2 s2', ['hips', 'hamstrings', 'ankles', 'shins'], ['calf', 'legCurl', 'core', 'glute'], bends),
    p('kick', 'High kick or drill team', 'Kick after kick at eye level, in one line.', 't3 p2 s2', ['hips', 'hamstrings', 'groin', 'lower back'], ['legCurl', 'glute', 'core', 'calf'], bends),
    p('partner', 'Lifting partner', 'Lift someone overhead and set them down softly.', 's3 p3 t1', ['shoulders', 'lower back', 'knees'], ['triceps', 'glute', 'core', 'rearDelt']),
    p('ballroom', 'Ballroom, Latin or swing', 'Quick feet and a tall frame, dance after dance.', 't3 s2 p1', ['ankles', 'hips', 'lower back'], ['calf', 'rearDelt', 'core', 'glute']),
    p('folk', 'Folk or cultural dance', 'Every tradition: stamps, jumps, turns and strong legs.', 't3 p2 s2', ['ankles', 'shins', 'knees'], ['calf', 'lunge', 'core', 'glute']),
  ] },
  { id: 'gymnastics', group: 'move', label: 'Gymnastics', stamina: 'repeats', event: 'meet', kinds: true, leaps: true, looks: true, also: ['gymnastics', 'gym meet', 'artistic gymnastics', 'rhythmic gymnastics', 'trampoline', 'tumbling', 'acro', 'acrobatics', 'acrobatic gymnastics', 'aerobic gymnastics', 'pommel horse'], positions: [
    p('all', 'All-around', 'Every event: strong, springy and steady.', 's3 p3 v1', ['wrists', 'ankles', 'lower back', 'shoulders'], ['core', 'vPull', 'calf', 'rearDelt'], { group: 'Artistic', ...both }),
    p('floor', 'Floor or vault', 'A fast run, a hard punch and a safe landing.', 'p3 v3 s2', ['ankles', 'wrists', 'knees', 'lower back'], ['calf', 'legCurl', 'core', 'lunge'], { group: 'Artistic', ...both }),
    p('bars', 'Uneven bars, high bar or parallel bars', 'Swing, let go and catch.', 's3 p3', ['shoulders', 'elbows', 'wrists', 'lower back'], ['vPull', 'core', 'rearDelt', 'triceps'], { group: 'Artistic', ...both }),
    p('beam', 'Balance beam', 'Quiet, strong and exact on four inches.', 's3 p3', ['ankles', 'hips', 'wrists', 'lower back'], ['core', 'glute', 'calf', 'lunge'], { group: 'Artistic', ...both }),
    p('rings', 'Rings or pommel horse', 'Hold your whole body on straight arms.', 's3 p2', ['shoulders', 'elbows', 'wrists'], ['vPull', 'triceps', 'core', 'rearDelt'], { group: 'Artistic', ...hands }),
    p('rhythmic', 'Rhythmic', 'Leaps, turns and a very big range, with an apparatus.', 's3 p2 t2', ['lower back', 'hips', 'ankles'], ['core', 'glute', 'calf', 'legCurl'], { group: 'More kinds', ...bends }),
    p('tramp', 'Trampoline or double mini', 'Height, flips and a still landing.', 'p3 s3', ['ankles', 'lower back', 'knees', 'neck'], land, { group: 'More kinds' }),
    p('tumbling', 'Power tumbling', 'Eight skills in a row, faster and faster.', 'p3 v3 s3', ['wrists', 'ankles', 'elbows', 'knees'], ['calf', 'core', 'legCurl', 'rearDelt'], { group: 'More kinds', ...both }),
    p('acrotop', 'Acrobatic, top', 'Handstands and flips on top of a partner.', 's3 p2', ['wrists', 'shoulders', 'lower back'], ['core', 'triceps', 'rearDelt', 'glute'], { group: 'More kinds', ...both }),
    p('acrobase', 'Acrobatic, base or middle', 'Lift, hold and throw your partner.', 's3 p3', ['shoulders', 'wrists', 'lower back', 'knees'], ['triceps', 'glute', 'core', 'rearDelt'], { group: 'More kinds', ...hands }),
    p('aerobic', 'Aerobic', 'Push-ups, jumps and kicks without a stop.', 't3 p3 s3', ['wrists', 'hips', 'shoulders'], ['core', 'triceps', 'calf', 'legCurl'], { group: 'More kinds', ...both }),
  ] },
  { id: 'figure', group: 'move', label: 'Figure skating', stamina: 'repeats', event: 'competition', kinds: true, leaps: true, looks: true, also: ['ice skating', 'figure skating', 'ice dance', 'ice dancing', 'synchronized skating', 'synchro skating', 'pairs skating'], positions: [
    p('single', 'Singles', 'Jump, turn fast and land on one leg.', 'p3 s3 t2', ['ankles', 'shins', 'hips', 'lower back'], ['calf', 'glute', 'core', 'lunge'], bends),
    p('pairlift', 'Pairs, lifting partner', 'Lift and throw while you skate.', 's3 p3 t2', ['shoulders', 'lower back', 'knees'], ['triceps', 'glute', 'core', 'rearDelt']),
    p('pairfly', 'Pairs, flying partner', 'Stay tight in the air and land the throw.', 's3 p3 t1', ['ankles', 'hips', 'shoulders', 'neck'], ['core', 'glute', 'calf', 'rearDelt'], bends),
    p('ice', 'Ice dance', 'Deep edges, close together, for four minutes.', 's3 t2 p1', ['groin', 'hips', 'lower back', 'knees'], ['glute', 'lunge', 'core', 'legCurl'], bends),
    p('synchro', 'Synchronized', 'Hold the line at speed, arm in arm.', 't3 s2 p2', ['knees', 'shoulders', 'ankles'], ['lunge', 'core', 'rearDelt', 'calf'], bends),
  ] },
  { id: 'guard', group: 'move', label: 'Color guard, baton or marching band', stamina: 'repeats', event: 'show', kinds: true, also: ['color guard', 'winter guard', 'winterguard', 'baton', 'baton twirling', 'twirling', 'marching band', 'drumline', 'drum corps', 'majorette'], positions: [
    p('guard', 'Color guard or winter guard', 'Spin, toss and catch while you dance.', 's3 p2 t2', ['wrists', 'shoulders', 'ankles', 'lower back'], ['rearDelt', 'core', 'calf', 'glute'], bends),
    p('baton', 'Baton twirler', 'High tosses, spins under them and quick hands.', 'p3 v2 s2 t1', ['wrists', 'ankles', 'shoulders'], ['calf', 'rearDelt', 'core', 'lunge'], bends),
    p('horn', 'Marching, winds', 'Hold your horn up and march for hours.', 't3 s2', ['shoulders', 'lower back', 'shins', 'knees'], ['rearDelt', 'core', 'calf', 'glute']),
    p('drum', 'Marching, drums', 'Carry the drum and play every note.', 's3 t3', ['lower back', 'shoulders', 'wrists', 'shins'], ['core', 'rearDelt', 'traps', 'calf']),
  ] },
  { id: 'jumprope', group: 'move', label: 'Jump rope', stamina: 'repeats', event: 'competition', kinds: true, leaps: true, also: ['double dutch', 'rope skipping', 'skipping rope'], positions: [
    p('speed', 'Speed', 'As many jumps as you can, on light feet.', 'v3 t3 p2', ['shins', 'ankles', 'wrists'], ['calf', 'core', 'legCurl', 'rearDelt']),
    p('free', 'Freestyle', 'Tricks, multiples and landings.', 'p3 t2 s2', ['ankles', 'wrists', 'knees'], ['calf', 'core', 'rearDelt', 'lunge'], hands),
    p('dutch', 'Double Dutch, jumper or turner', 'Jump between two ropes, or keep them even.', 'p3 t3 s1', ['shins', 'ankles', 'shoulders'], ['calf', 'rearDelt', 'core', 'lunge']),
  ] },

  // ---- water, wheels and endurance ----
  { id: 'diving', group: 'run', label: 'Diving', stamina: 'repeats', event: 'meet', kinds: true, leaps: true, looks: true, also: ['diving', 'springboard', 'platform diving', 'cliff diving'], positions: [
    p('spring', 'Springboard', 'Ride the board, jump high and close tight.', 'p3 s3', ['lower back', 'shoulders', 'knees', 'wrists'], ['calf', 'core', 'lunge', 'rearDelt'], bends),
    p('platform', 'Platform', 'Hit the water with strong, straight arms.', 'p3 s3', ['wrists', 'shoulders', 'lower back', 'neck'], ['core', 'triceps', 'rearDelt', 'calf'], both),
  ] },
  { id: 'artswim', group: 'run', label: 'Artistic swimming', stamina: 'repeats', by: 'swim', event: 'competition', kinds: true, looks: true, also: ['artistic swimming', 'synchronized swimming', 'synchro'], positions: [
    p('solo', 'Solo or duet', 'Long holds upside down, with a smile after it.', 't3 s3 p1', ['shoulders', 'hips', 'lower back', 'knees'], ['core', 'rearDelt', 'glute', 'vPull'], bends),
    p('flyer', 'Team, flyer', 'Jump off the lift, flip and dive.', 'p3 s3 t2', ['shoulders', 'lower back', 'neck'], ['core', 'calf', 'glute', 'rearDelt'], bends),
    p('base', 'Team, base or pusher', 'Push someone out of the water from below.', 's3 p3 t3', ['shoulders', 'knees', 'lower back'], ['glute', 'triceps', 'core', 'rearDelt'], bends),
  ] },
  { id: 'paddle', group: 'run', label: 'Kayak, canoe or paddling', stamina: 'runs', by: 'paddle', event: 'race', kinds: true, also: ['kayaking', 'kayak', 'canoeing', 'canoe', 'paddling', 'canoe paddling', 'dragon boat', 'outrigger', 'paddle boarding', 'paddleboarding', 'sup', 'rafting'], positions: [
    p('sprint', 'Kayak or canoe sprint', 'Turn from the hips and pull hard to the line.', 's3 p3 t3', ['shoulders', 'lower back', 'wrists'], pull),
    p('slalom', 'Whitewater or slalom', 'Quick strokes and turns in moving water.', 'p3 s3 v2 t2', ['shoulders', 'lower back', 'elbows'], pull),
    p('team', 'Outrigger or dragon boat paddler', 'Every stroke together, with your whole back.', 't3 s3 p2', ['shoulders', 'lower back', 'neck'], pull),
    p('steer', 'Steerer or drummer', 'Set the beat and keep the boat straight.', 's3 t1', ['lower back', 'shoulders', 'knees'], steady),
    p('sup', 'Paddle board racing', 'Stand steady and pull for miles.', 't3 s2', ['shoulders', 'lower back', 'knees'], ['core', 'vPull', 'rearDelt', 'lunge']),
  ] },
  { id: 'pentathlon', group: 'run', label: 'Modern pentathlon or obstacle racing', stamina: 'runs', event: 'competition', kinds: true, also: ['modern pentathlon', 'tetrathlon', 'biathle', 'obstacle course racing', 'obstacle racing', 'ocr', 'spartan race', 'ninja', 'ninja warrior'], positions: [
    p('modern', 'Modern pentathlon', 'Fence, swim, shoot, run and climb obstacles in one day.', 't3 v2 s2 p2', ['shoulders', 'shins', 'groin'], ['vPull', 'calf', 'lunge', 'core']),
    p('ocr', 'Obstacle course racing', 'Run, carry, climb and hang.', 't3 s3 p1', ['shoulders', 'ankles', 'elbows'], ['vPull', 'calf', 'core', 'lunge']),
    p('ninja', 'Ninja', 'Hang, swing and land.', 's3 p3', ['shoulders', 'elbows', 'fingers', 'ankles'], pull, grips),
  ] },

  // ---- rackets, golf's neighbours ----
  { id: 'tennis', group: 'racket', label: 'Tennis', stamina: 'repeats', event: 'match', kinds: true, also: ['soft tennis', 'beach tennis'], positions: [
    p('singles', 'Singles', 'Quick side steps and a fast arm, for hours.', 'v3 p3 t3 s1', ['shoulders', 'elbows', 'lower back', 'ankles'], ['rearDelt', 'lunge', 'core', 'calf']),
    p('doubles', 'Doubles', 'Big serves, quick hands and first steps to the net.', 'p3 v3 s2 t1', ['shoulders', 'elbows', 'groin', 'ankles'], ['rearDelt', 'lunge', 'core', 'calf']),
  ] },
  { id: 'badminton', group: 'racket', label: 'Badminton', stamina: 'repeats', event: 'match', kinds: true, leaps: true, positions: [
    p('singles', 'Singles', 'Lunge to every corner and jump for the smash.', 'v3 t3 p3', ['ankles', 'knees', 'shoulders'], ['lunge', 'calf', 'rearDelt', 'core']),
    p('doubles', 'Doubles or mixed', 'Fast hands and fast swaps.', 'v3 p3 t2 s1', ['shoulders', 'ankles', 'elbows'], ['lunge', 'rearDelt', 'calf', 'core']),
  ] },
  { id: 'pickleball', group: 'racket', label: 'Pickleball', stamina: 'repeats', event: 'match', kinds: true, positions: [
    p('singles', 'Singles', 'Cover the whole court with short sprints.', 'v3 t2 p2 s1', ['ankles', 'shins', 'elbows', 'shoulders'], ['lunge', 'calf', 'core', 'rearDelt']),
    p('doubles', 'Doubles', 'Stay low at the kitchen line with quick hands.', 'v3 s2 p1', ['elbows', 'knees', 'lower back', 'ankles'], ['lunge', 'glute', 'core', 'rearDelt']),
  ] },
  { id: 'tabletennis', group: 'racket', label: 'Table tennis', stamina: 'repeats', event: 'match', also: ['ping pong', 'ping-pong'], positions: [
    p('player', 'Singles or doubles', 'Small steps and fast hands from a low stance.', 'v3 p2 s1', ['shoulders', 'lower back', 'knees'], ['lunge', 'rearDelt', 'core', 'calf']),
  ] },
  { id: 'squash', group: 'racket', label: 'Squash, racquetball or padel', stamina: 'repeats', event: 'match', kinds: true, also: ['squash', 'racquetball', 'padel', 'paddle tennis', 'platform tennis'], positions: [
    p('squash', 'Squash', 'Lunge, turn and get back to the middle.', 't3 v3 p2 s1', ['ankles', 'groin', 'lower back', 'elbows'], ['lunge', 'glute', 'core', 'calf']),
    p('rball', 'Racquetball', 'Hit hard off every wall.', 'p3 v3 t2', ['shoulders', 'elbows', 'knees'], ['lunge', 'rearDelt', 'core', 'calf']),
    p('padel', 'Padel or platform tennis', 'Doubles with walls: quick turns and overheads.', 'v3 p2 t2 s1', ['shoulders', 'elbows', 'ankles'], ['rearDelt', 'lunge', 'core', 'calf']),
  ] },
  { id: 'bowling', group: 'racket', label: 'Bowling, bocce or cornhole', stamina: 'repeats', event: 'tournament', kinds: true, also: ['bowling', 'bocce', 'cornhole', 'corn toss', 'lawn bowls', 'horseshoes', 'darts'], positions: [
    p('bowl', 'Bowling', 'The same slide and swing, game after game.', 's3 p1', ['wrists', 'lower back', 'knees', 'fingers'], ['lunge', 'core', 'glute', 'rearDelt']),
    p('toss', 'Bocce, cornhole or lawn bowls', 'A smooth arm on steady legs.', 's3 p1', ['lower back', 'shoulders', 'knees'], ['core', 'lunge', 'rearDelt', 'glute']),
  ] },

  // ---- wrestling, martial arts, lifting, climbing ----
  { id: 'wrestling', group: 'fight', label: 'Wrestling', stamina: 'repeats', classes: true, event: 'match', kinds: true, also: ['wrestling', 'freestyle wrestling', 'greco-roman', 'folkstyle', 'beach wrestling', 'arm wrestling', 'sumo'], positions: [
    p('folk', 'Folkstyle', 'Shoot, ride and get out from the bottom.', 's3 p3 t3', ['neck', 'shoulders', 'knees'], ['vPull', 'core', 'glute', 'biceps']),
    p('free', 'Freestyle', 'Leg attacks, lifts and quick exposure.', 'p3 s3 t3 v2', ['knees', 'neck', 'shoulders'], ['glute', 'vPull', 'core', 'lunge']),
    p('greco', 'Greco-Roman', 'All upper body: grip, pull and throw.', 's3 p3 t2', ['neck', 'lower back', 'shoulders'], ['vPull', 'traps', 'core', 'biceps']),
  ] },
  { id: 'judo', group: 'fight', label: 'Judo, jiu-jitsu or sambo', stamina: 'repeats', classes: true, event: 'match', kinds: true, also: ['judo', 'jiu-jitsu', 'jiu jitsu', 'bjj', 'brazilian jiu-jitsu', 'sambo', 'grappling'], positions: [
    p('judo', 'Judo', 'Break the grip and throw in one turn.', 'p3 s3 t2', ['shoulders', 'knees', 'fingers'], ['vPull', 'glute', 'core', 'biceps']),
    p('bjj', 'Jiu-jitsu', 'Hold, pull and move from the ground.', 's3 t3 p1', ['neck', 'fingers', 'lower back', 'knees'], ['vPull', 'core', 'glute', 'biceps']),
    p('sambo', 'Sambo', 'Throw them, then work on the ground.', 's3 p3 t2', ['shoulders', 'knees', 'neck'], ['vPull', 'glute', 'core', 'legCurl']),
  ] },
  { id: 'boxing', group: 'fight', label: 'Boxing, kickboxing or MMA', stamina: 'repeats', classes: true, event: 'match', kinds: true, also: ['boxing', 'kickboxing', 'muay thai', 'mma', 'mixed martial arts', 'savate'], positions: [
    p('box', 'Boxing', 'Fast hands from the legs, round after round.', 'p3 v3 t3', ['shoulders', 'wrists', 'elbows', 'neck'], ['core', 'rearDelt', 'calf', 'lunge']),
    p('kick', 'Kickboxing or Muay Thai', 'Punch, kick and knee with your whole body.', 'p3 t3 v2 s2', ['shins', 'hips', 'shoulders', 'neck'], ['core', 'glute', 'calf', 'rearDelt'], bends),
    p('mma', 'MMA', 'Strike, wrestle and get up again.', 's3 p3 t3', ['neck', 'shoulders', 'knees'], ['vPull', 'core', 'glute', 'legCurl']),
  ] },
  { id: 'martial', group: 'fight', label: 'Karate, taekwondo or kung fu', stamina: 'repeats', classes: true, event: 'competition', kinds: true, also: ['martial arts', 'karate', 'taekwondo', 'tae kwon do', 'kung fu', 'wushu', 'hapkido', 'kendo', 'aikido', 'capoeira'], positions: [
    p('tkd', 'Taekwondo sparring', 'Fast, high kicks off either leg.', 'p3 v3 t2', ['hips', 'hamstrings', 'groin', 'ankles'], ['legCurl', 'glute', 'calf', 'core'], bends),
    p('karate', 'Karate sparring', 'In and out in one fast step.', 'v3 p3 t2', ['groin', 'knees', 'hamstrings'], ['lunge', 'legCurl', 'calf', 'core'], bends),
    p('forms', 'Forms, kata or wushu', 'Low stances, high kicks and full control.', 's3 p3 t1', ['knees', 'hips', 'ankles', 'lower back'], ['lunge', 'glute', 'core', 'calf'], bends),
  ] },
  { id: 'fencing', group: 'fight', label: 'Fencing', stamina: 'repeats', event: 'tournament', kinds: true, positions: [
    p('foil', 'Foil', 'Small steps, quick hands and one long lunge.', 'v3 p3 t1', ['groin', 'hamstrings', 'ankles', 'knees'], ['lunge', 'legCurl', 'calf', 'core']),
    p('epee', 'Epee', 'Patience, distance and long bouts.', 'v3 p2 t3', ['knees', 'groin', 'wrists'], ['lunge', 'calf', 'core', 'legCurl']),
    p('sabre', 'Sabre', 'Explode off the line.', 'p3 v3 s2', ['hamstrings', 'groin', 'ankles'], ['legCurl', 'lunge', 'glute', 'calf']),
  ] },
  { id: 'lifting', group: 'fight', label: 'Weightlifting or powerlifting', stamina: 'repeats', classes: true, event: 'meet', kinds: true, also: ['weightlifting', 'olympic weightlifting', 'olympic lifting', 'powerlifting', 'strongman', 'strongwoman', 'highland games'], positions: [
    p('oly', 'Olympic weightlifting', 'Snatch, and clean and jerk, with speed.', 'p3 s3', ['knees', 'lower back', 'shoulders', 'wrists'], ['core', 'glute', 'traps', 'rearDelt']),
    p('power', 'Powerlifting', 'One heavy squat, bench press and deadlift.', 's3 z2', ['lower back', 'hips', 'shoulders'], ['glute', 'core', 'triceps', 'legCurl']),
    p('strong', 'Strongman or strongwoman', 'Carry, press and pull odd, heavy things.', 's3 z3 p2 t1', ['lower back', 'elbows', 'shoulders'], ['traps', 'core', 'glute', 'biceps']),
  ] },
  { id: 'fitness', group: 'fight', label: 'CrossFit or fitness racing', stamina: 'repeats', event: 'competition', kinds: true, also: ['crossfit', 'hyrox', 'functional fitness', 'fitness racing', 'deka'], positions: [
    p('cross', 'CrossFit', 'A bit of everything, fast.', 's3 p3 t3', ['shoulders', 'lower back', 'knees', 'wrists'], ['core', 'vPull', 'rearDelt', 'glute'], hands),
    p('hyrox', 'Fitness racing', 'Run, push, pull and run again.', 't3 s3 p1', ['shins', 'lower back', 'knees'], ['lunge', 'calf', 'core', 'legCurl']),
  ] },
  { id: 'climbing', group: 'fight', label: 'Climbing', stamina: 'repeats', event: 'competition', kinds: true, also: ['rock climbing', 'bouldering', 'sport climbing', 'lead climbing', 'speed climbing', 'ice climbing', 'mountaineering'], positions: [
    p('boulder', 'Bouldering', 'Short, hard moves, and safe falls.', 's3 p3', ['fingers', 'shoulders', 'elbows', 'ankles'], pull, grips),
    p('lead', 'Lead or top rope', 'Keep pulling when your forearms burn.', 's3 t3', ['fingers', 'elbows', 'shoulders'], pull, grips),
    p('speed', 'Speed climbing', 'Fifteen meters straight up, all out.', 'p3 v3 s3', ['shoulders', 'fingers', 'knees'], ['vPull', 'lunge', 'glute', 'core'], grips),
  ] },

  // ---- snow and ice ----
  { id: 'alpine', group: 'ice', label: 'Alpine skiing', stamina: 'repeats', event: 'race', kinds: true, also: ['ski', 'skiing', 'ski team', 'downhill skiing', 'ski racing'], positions: [
    p('tech', 'Slalom or giant slalom', 'Quick turns, one after the other.', 's3 p3 t1', ['knees', 'lower back', 'groin'], ['lunge', 'legCurl', 'core', 'glute']),
    p('fast', 'Downhill or super-G', 'Hold a low tuck at high speed.', 's3 p3 z1 t1', ['knees', 'lower back', 'neck'], ['glute', 'legCurl', 'core', 'lunge']),
  ] },
  { id: 'freeski', group: 'ice', label: 'Freestyle skiing', stamina: 'repeats', event: 'competition', kinds: true, leaps: true, also: ['freestyle skiing', 'moguls', 'aerials', 'slopestyle', 'halfpipe', 'ski cross', 'freeskiing'], positions: [
    p('mogul', 'Moguls', 'Soak up every bump with fast legs.', 's3 p3 v2', ['knees', 'lower back', 'hips'], ['lunge', 'legCurl', 'core', 'glute']),
    p('park', 'Slopestyle, halfpipe or big air', 'Spin, grab and land.', 'p3 s3', ['knees', 'ankles', 'shoulders', 'lower back'], ['lunge', 'legCurl', 'calf', 'core']),
    p('aerial', 'Aerials', 'Flips off the kicker, landed on your feet.', 'p3 s3', ['knees', 'neck', 'lower back', 'ankles'], ['core', 'lunge', 'legCurl', 'glute']),
    p('cross', 'Ski cross', 'Out of the gate first, with others next to you.', 'p3 s3 t1', ['knees', 'shoulders', 'lower back'], ['glute', 'lunge', 'legCurl', 'core']),
  ] },
  { id: 'nordic', group: 'ice', label: 'Cross-country skiing or biathlon', stamina: 'runs', event: 'race', kinds: true, also: ['cross country skiing', 'cross-country skiing', 'nordic skiing', 'nordic', 'biathlon', 'nordic combined', 'ski jumping', 'snowshoeing', 'ski mountaineering', 'skimo'], positions: [
    p('dist', 'Distance', 'Push with arms and legs for miles.', 't3 s2 p1', ['lower back', 'shoulders', 'shins'], ['vPull', 'triceps', 'core', 'legCurl']),
    p('sprint', 'Sprint', 'A few minutes flat out, several times a day.', 't3 p3 s2 v2', ['shoulders', 'groin', 'lower back'], ['vPull', 'triceps', 'glute', 'core']),
    p('bi', 'Biathlon', 'Race hard, then stand still and hit the target.', 't3 s2 p1', ['lower back', 'shoulders', 'neck'], ['vPull', 'core', 'triceps', 'rearDelt']),
    p('jump', 'Ski jumping or Nordic combined', 'One explosive push at the right moment.', 'p3 s3 t1', ['knees', 'ankles', 'lower back'], ['calf', 'glute', 'lunge', 'core']),
  ] },
  { id: 'snowboard', group: 'ice', label: 'Snowboarding', stamina: 'repeats', event: 'competition', kinds: true, leaps: true, also: ['snowboard', 'boardercross', 'snowboard cross'], positions: [
    p('park', 'Slopestyle, halfpipe or big air', 'Spin, grab and land.', 'p3 s3', ['wrists', 'ankles', 'knees', 'shoulders'], ['lunge', 'calf', 'core', 'glute']),
    p('cross', 'Snowboard cross', 'Pull out of the gate and pump the course.', 'p3 s3 t1', ['knees', 'wrists', 'lower back'], ['glute', 'core', 'lunge', 'legCurl']),
    p('race', 'Slalom or giant slalom', 'Carve low with strong legs.', 's3 p3', ['knees', 'lower back', 'ankles'], ['lunge', 'glute', 'core', 'legCurl']),
  ] },
  { id: 'speedskate', group: 'ice', label: 'Speed skating', stamina: 'repeats', event: 'race', kinds: true, also: ['short track', 'long track', 'inline speed skating'], positions: [
    p('short', 'Short track', 'Lean, pass and push in every corner.', 'p3 s3 t3 v2', ['groin', 'lower back', 'knees'], ['lunge', 'glute', 'core', 'legCurl']),
    p('sprint', 'Long track, 500 and 1,000 meters', 'Explode, stay low and push to the side.', 'p3 s3 v3', ['groin', 'lower back', 'hamstrings'], ['glute', 'lunge', 'legCurl', 'core']),
    p('long', 'Long track, 1,500 meters and up', 'Hold a deep sit when it burns.', 't3 s3 p2', ['lower back', 'groin', 'knees'], ['lunge', 'glute', 'core', 'legCurl']),
  ] },
  { id: 'sliding', group: 'ice', label: 'Bobsled, skeleton or luge', stamina: 'repeats', event: 'race', kinds: true, also: ['bobsled', 'bobsleigh', 'skeleton', 'luge'], positions: [
    p('push', 'Bobsled, push athlete or brakeman', 'Sprint and push something very heavy.', 'p3 s3 v3 z2', ['hamstrings', 'lower back', 'neck'], ['legCurl', 'glute', 'calf', 'core']),
    p('pilot', 'Bobsled pilot', 'Push hard, jump in and steer.', 'p3 s3 v2', ['neck', 'hamstrings', 'shoulders'], ['legCurl', 'glute', 'core', 'rearDelt']),
    p('skel', 'Skeleton', 'Sprint bent over, then lie still at top speed.', 'v3 p3 s2', ['hamstrings', 'neck', 'lower back'], ['legCurl', 'glute', 'calf', 'core']),
    p('luge', 'Luge', 'Pull off the handles, then steer with your legs.', 's3 p3', ['neck', 'shoulders', 'fingers'], ['vPull', 'core', 'rearDelt', 'triceps']),
  ] },
  { id: 'curling', group: 'ice', label: 'Curling', stamina: 'repeats', positions: [
    p('sweep', 'Lead or second', 'Sweep hard, stone after stone.', 's3 t2', ['shoulders', 'lower back', 'groin'], ['core', 'lunge', 'rearDelt', 'triceps']),
    p('skip', 'Third (vice) or skip', 'Read the ice, call it and make the last shot.', 's3 t1', ['groin', 'knees', 'lower back'], ['lunge', 'glute', 'core', 'rearDelt']),
  ] },

  // ---- outside ----
  { id: 'skate', group: 'outside', label: 'Skateboarding or roller sports', stamina: 'repeats', event: 'competition', kinds: true, leaps: true, also: ['skateboarding', 'skateboard', 'skating', 'inline skating', 'scooter', 'freestyle scooter', 'longboarding'], positions: [
    p('street', 'Street', 'Pop, land and roll away.', 'p3 s2 t1', ['ankles', 'knees', 'wrists'], land),
    p('park', 'Park or vert', 'Pump for speed and hold on in the air.', 'p3 s3 t1', ['knees', 'wrists', 'shoulders', 'ankles'], land),
    p('roll', 'Inline or scooter', 'Speed, tricks and safe landings.', 'p3 s2', ['wrists', 'ankles', 'knees'], land),
  ] },
  { id: 'surf', group: 'outside', label: 'Surfing or wakeboarding', stamina: 'repeats', event: 'competition', kinds: true, also: ['surfing', 'surf', 'bodyboarding', 'longboard surfing', 'wakeboarding', 'water skiing', 'waterskiing', 'wakesurfing'], positions: [
    p('short', 'Shortboard', 'Paddle, pop up and turn hard.', 'p3 t3 s2', ['shoulders', 'lower back', 'knees'], ['rearDelt', 'core', 'vPull', 'lunge']),
    p('long', 'Longboard', 'Paddle far and walk the board with balance.', 't3 s2', ['shoulders', 'neck', 'lower back'], ['rearDelt', 'core', 'glute', 'vPull']),
    p('wake', 'Wakeboarding or water skiing', 'Hold the rope, jump and land.', 's3 p3', ['knees', 'shoulders', 'elbows', 'lower back'], ['vPull', 'core', 'glute', 'lunge']),
  ] },
  { id: 'parkour', group: 'outside', label: 'Parkour', stamina: 'repeats', event: 'competition', kinds: true, leaps: true, also: ['free running', 'freerunning', 'tricking'], positions: [
    p('speed', 'Speed', 'Run, vault and climb the shortest way.', 'v3 p3 s2 t1', ['ankles', 'knees', 'wrists', 'shoulders'], ['calf', 'lunge', 'vPull', 'core'], hands),
    p('style', 'Freestyle', 'Flips, swings and quiet landings.', 'p3 s3', ['ankles', 'wrists', 'knees', 'shoulders'], ['calf', 'core', 'lunge', 'vPull'], both),
  ] },
  { id: 'horse', group: 'outside', label: 'Horse riding', stamina: 'repeats', event: 'show', kinds: true, also: ['equestrian', 'horseback riding', 'horse riding', 'dressage', 'show jumping', 'eventing', 'western riding', 'horse racing', 'jockey', 'horse polo', 'vaulting'], positions: [
    p('jump', 'Jumping or hunter', 'Fold, stay with the horse and land softly.', 's3 p1 t1', ['lower back', 'knees', 'groin'], ['core', 'glute', 'lunge', 'rearDelt']),
    p('dress', 'Dressage or flat', 'Sit deep and still, with quiet hands.', 's3 t1', ['lower back', 'groin', 'neck'], ['core', 'glute', 'rearDelt', 'lunge']),
    p('event', 'Eventing', 'Three tests, and a long gallop in a half seat.', 's3 t2', ['lower back', 'knees', 'shoulders'], ['core', 'lunge', 'glute', 'rearDelt']),
    p('west', 'Western or reining', 'A steady seat through slides and spins.', 's3 t1', ['lower back', 'hips', 'knees'], ['core', 'glute', 'lunge', 'rearDelt']),
    p('jockey', 'Horse racing', 'Hold a crouch above a galloping horse.', 's3 t3', ['lower back', 'knees', 'shoulders'], ['core', 'glute', 'lunge', 'vPull']),
    p('polo', 'Polo', 'Ride with one hand and swing with the other.', 's3 p2 t1', ['shoulders', 'wrists', 'lower back'], ['core', 'rearDelt', 'glute', 'lunge']),
    p('vault', 'Vaulting', 'Gymnastics on a moving horse.', 's3 p3', ['ankles', 'wrists', 'lower back', 'hips'], ['core', 'glute', 'calf', 'rearDelt'], both),
  ] },
  { id: 'rodeo', group: 'outside', label: 'Rodeo', stamina: 'repeats', event: 'competition', kinds: true, also: ['bull riding', 'barrel racing', 'roping', 'team roping', 'breakaway roping', 'goat tying', 'steer wrestling', 'bronc riding', 'pole bending'], positions: [
    p('barrel', 'Barrel racing or pole bending', 'Fast, tight turns together.', 's3 p2', ['groin', 'lower back', 'knees'], ['core', 'glute', 'lunge', 'rearDelt']),
    p('rough', 'Bull or bronc riding', 'Hold on with one hand and your legs.', 's3 p3', ['groin', 'shoulders', 'neck', 'elbows'], ['core', 'glute', 'biceps', 'traps']),
    p('rope', 'Team roping or breakaway', 'Swing, throw and time it right.', 's3 p2', ['shoulders', 'fingers', 'lower back'], ['rearDelt', 'core', 'glute', 'lunge']),
    p('tie', 'Tie-down roping or goat tying', 'Off the horse, sprint, lift and tie.', 'p3 v3 s3', ['knees', 'hamstrings', 'lower back'], ['glute', 'legCurl', 'core', 'lunge']),
    p('steer', 'Steer wrestling', 'Slide down, plant your feet and turn it.', 's3 p3 z3', ['knees', 'shoulders', 'neck'], ['traps', 'glute', 'core', 'biceps']),
  ] },
  { id: 'motor', group: 'outside', label: 'Motocross or motor racing', stamina: 'repeats', event: 'race', kinds: true, also: ['motocross', 'supercross', 'dirt bike', 'karting', 'go-karting', 'motor racing', 'car racing', 'motorcycle racing', 'atv racing', 'snowmobile racing'], positions: [
    p('moto', 'Motocross or dirt bike', 'Stand, grip with your knees and steer for the whole race.', 's3 t3 p2', ['wrists', 'shoulders', 'knees', 'lower back'], ['core', 'rearDelt', 'lunge', 'vPull']),
    p('kart', 'Karting or car racing', 'Hold your head and hands steady in every corner.', 's3 t2', ['neck', 'shoulders', 'lower back'], ['rearDelt', 'core', 'traps', 'glute']),
  ] },
  { id: 'sailing', group: 'outside', label: 'Sailing or windsurfing', stamina: 'repeats', event: 'race', kinds: true, also: ['sailing', 'windsurfing', 'kitesurfing', 'kiteboarding', 'kite surfing', 'wing foiling'], positions: [
    p('skip', 'Skipper or helm', 'Steer, plan and hike out.', 's3 t2', ['lower back', 'knees', 'shoulders'], ['core', 'lunge', 'rearDelt', 'glute']),
    p('crew', 'Crew', 'Pull the lines, move fast and hang over the side.', 's3 p2 t2', ['lower back', 'shoulders', 'knees'], ['core', 'vPull', 'biceps', 'lunge']),
    p('wind', 'Windsurfing or kite', 'Pump, hold and jump.', 's3 t3 p1', ['lower back', 'elbows', 'shoulders'], ['vPull', 'core', 'rearDelt', 'glute']),
  ] },

  // ---- steady hands ----
  { id: 'archery', group: 'aim', label: 'Archery', stamina: 'repeats', event: 'tournament', kinds: true, also: ['bow', 'bowhunting', 'field archery', '3d archery'], positions: [
    p('recurve', 'Recurve or barebow', 'Draw, hold and let go the same way, over 100 times a day.', 's3 t1', ['shoulders', 'elbows', 'fingers', 'neck'], ['rearDelt', 'core', 'traps', 'glute']),
    p('compound', 'Compound', 'A strong pull, then a quiet hold.', 's3', ['shoulders', 'elbows', 'neck'], ['rearDelt', 'core', 'traps', 'glute']),
  ] },
  { id: 'shooting', group: 'aim', label: 'Target shooting', stamina: 'repeats', event: 'match', kinds: true, also: ['riflery', 'rifle', 'air rifle', 'air riflery', 'pistol', 'trap shooting', 'skeet', 'clay target', 'sporting clays', 'marksmanship'], positions: [
    p('rifle', 'Rifle', 'Stand, kneel and lie as still as a stone.', 's3 t1', ['lower back', 'neck', 'shoulders'], steady),
    p('pistol', 'Pistol', 'One steady arm and a calm breath.', 's3 t1', ['shoulders', 'lower back', 'elbows'], steady),
    p('clay', 'Trap, skeet or clays', 'Turn smoothly and hold up a heavy gun all day.', 's3 t1', ['shoulders', 'lower back', 'neck'], steady),
  ] },
  { id: 'fishing', group: 'aim', label: 'Fishing', stamina: 'repeats', event: 'tournament', also: ['bass fishing', 'fly fishing', 'angling', 'casting'], positions: [
    p('angler', 'Angler', 'Cast all day and stand steady on a moving boat.', 's3 t1', ['elbows', 'shoulders', 'lower back', 'wrists'], ['rearDelt', 'core', 'glute', 'lunge']),
  ] },
  { id: 'esports', group: 'aim', label: 'Esports', stamina: 'repeats', event: 'match', also: ['e-sports', 'gaming', 'competitive gaming', 'sim racing'], positions: [
    p('player', 'Player', 'Quick hands, a clear head and a strong back for long sessions.', 's3 t2', ['wrists', 'neck', 'lower back', 'shoulders'], steady),
  ] },
]
