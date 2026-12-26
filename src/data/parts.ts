import type { Exercise } from './exercises'

/**
 * The exact part of a muscle an exercise works hardest, where the angle or grip makes a difference.
 * Anything not listed goes by its first main muscle. Used to rotate through different parts and to name them on screen.
 */
export const PART_OF: Record<string, string> = {
  // chest
  'incline-db-press': 'upper chest', 'incline-bench-press': 'upper chest', 'incline-machine-press': 'upper chest', 'decline-push-up': 'upper chest',
  'triceps-dip': 'triceps, outer head', 'arnold-press': 'front shoulders', 'landmine-press': 'front shoulders', 'cable-woodchop': 'side abs',
  dip: 'lower chest', 'incline-push-up': 'lower chest',
  // shoulders
  'overhead-press': 'front shoulders', 'db-shoulder-press': 'front shoulders', 'machine-shoulder-press': 'front shoulders', 'pike-push-up': 'front shoulders',
  'kb-press': 'front shoulders', 'incline-front-raise': 'front shoulders',
  'lateral-raise': 'side shoulders', 'cable-lateral-raise': 'side shoulders', 'band-lateral-raise': 'side shoulders',
  'rear-delt-fly': 'rear shoulders', 'reverse-pec-deck': 'rear shoulders', 'reverse-cable-fly': 'rear shoulders', 'face-pull': 'rear shoulders',
  'band-pull-apart': 'rear shoulders', 'prone-y-raise': 'rear shoulders',
  // triceps: arms overhead stretches the long head, arms at your sides works the outer and inner heads more
  'overhead-triceps-extension': 'triceps, long head', 'skull-crusher': 'triceps, long head',
  'triceps-pushdown': 'triceps, outer head', 'single-arm-pushdown': 'triceps, outer head', 'band-pushdown': 'triceps, outer head',
  'one-arm-reverse-pushdown': 'triceps, inner head',
  // biceps: arms behind you stretches the long head, arms in front works the short head more
  'incline-db-curl': 'biceps, long head', 'bayesian-cable-curl': 'biceps, long head', 'concentration-curl': 'biceps, short head', 'hammer-curl': 'biceps, outer arm', 'reverse-cable-curl': 'forearms',
  // calves: bent knees take the upper calf out of it
  'seated-calf-raise': 'lower calves',
  // core
  'side-plank': 'side abs', 'russian-twist': 'side abs', 'kb-side-bend': 'side abs', 'kb-around-the-world': 'side abs', 'kb-seated-pass': 'side abs',
  'kb-windmill': 'side abs', 'kb-russian-twist': 'side abs', 'kb-suitcase-carry': 'side abs', 'kb-half-kneeling-press': 'front shoulders', 'kb-push-press': 'front shoulders', 'kb-clean-press': 'front shoulders', 'kb-triceps-extension': 'triceps, long head',
  // the lifts added on December 25, 2026
  'decline-bench-press': 'lower chest',
  'push-press': 'front shoulders',
  'upright-row': 'side shoulders',
  'wide-grip-barbell-curl': 'biceps, short head',
  'close-grip-barbell-curl': 'biceps, long head',
  'preacher-curl': 'biceps, short head',
  'incline-db-fly': 'upper chest',
  'decline-db-press': 'lower chest',
  'front-raise': 'front shoulders',
  'triceps-kickback': 'triceps, outer head',
  'spider-curl': 'biceps, short head',
  'rope-pushdown': 'triceps, outer head',
  'reverse-grip-pushdown': 'triceps, inner head',
  'cable-overhead-extension': 'triceps, long head',
  'high-to-low-cable-fly': 'lower chest',
  'low-to-high-cable-fly': 'upper chest',
  'pallof-press': 'side abs',
  'hip-abduction': 'side glutes',
  'straight-leg-raise': 'lower abs',
  'crunch': 'upper abs',
  'reverse-crunch': 'lower abs',
  'bicycle-crunch': 'side abs',
  'hollow-hold': 'deep core', 'hollow-rock': 'deep core', 'bird-dog': 'deep core', 'heel-tap': 'lower abs', 'flutter-kick': 'lower abs', 'leg-raise': 'lower abs',
  'toe-touch-crunch': 'upper abs', 'curl-up': 'upper abs', 'x-up': 'side abs', 'side-crunch': 'side abs', 'windshield-wiper': 'side abs', superman: 'lower back', 'reverse-plank': 'lower back',
  'standing-bicycle': 'side abs', 'standing-side-crunch': 'side abs', 'standing-dead-bug': 'deep core', 'standing-knee-press': 'deep core', 'standing-reach-crunch': 'upper abs', 'sumo-side-bend': 'side abs', 'lying-march': 'lower abs', 'marching-bridge': 'lower back',
  'one-leg-bridge': 'lower back', 'bear-hold': 'deep core', 'bear-rock': 'deep core', 'bear-shoulder-tap': 'deep core', 'single-leg-stretch': 'lower abs', 'double-leg-stretch': 'deep core', 'scissor-stretch': 'lower abs', 'straight-leg-lower': 'lower abs',
  'plank-step': 'deep core', 'plank-hip-dip': 'side abs', 'side-plank-dip': 'side abs', 'plank-walk': 'deep core', 'walkout': 'deep core', 'plank-up-down': 'deep core', 'spider-plank': 'side abs', 'cross-climber': 'side abs',
  'plank-arm-leg': 'deep core', 't-plank': 'side abs', 'side-v-up': 'side abs', 'side-plank-crunch': 'side abs', 'rolling-ball': 'deep core',
  'bridge-walkout': 'lower back', 'far-one-leg-bridge': 'lower back', 'reverse-plank-lift': 'lower back', swimmers: 'lower back', 'superman-rock': 'lower back', 'v-sit': 'upper abs', 'tuck-up': 'upper abs',
  'hanging-leg-raise': 'lower abs', 'dead-bug': 'deep core',
}
export const partOf = (e: Pick<Exercise, 'id' | 'primary' | 'custom'>): string | undefined => (e.custom ? undefined : PART_OF[e.id] ?? e.primary[0])
