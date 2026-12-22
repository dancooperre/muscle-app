import type { Muscle } from './exercises'

/** Warm-up and cool-down moves. These are timed, never logged as working sets. */
export interface MoveDef { id: string; name: string; cues: string[]; muscles?: Muscle[] }

/** Easy cardio: machines the user owns first, otherwise marching on the spot. */
export const EASY_CARDIO: { id: string; name: string; needs: 'machines' | 'none'; cues: string[] }[] = [
  { id: 'cardio-bike', name: 'Easy bike', needs: 'machines', cues: ['Easy pace, you can talk', 'Get a little warm'] },
  { id: 'cardio-row', name: 'Easy rowing machine', needs: 'machines', cues: ['Long, smooth strokes', 'Light effort'] },
  { id: 'cardio-march', name: 'March on the spot', needs: 'none', cues: ['Lift your knees', 'Swing your arms'] },
]

/** Moving (dynamic) stretches, chosen by what the day trains. */
export const MOBILITY: MoveDef[] = [
  { id: 'arm-circles', name: 'Arm circles', muscles: ['shoulders', 'chest', 'upper back'], cues: ['Start small, grow the circles', 'Keep your ribs down'] },
  { id: 'band-pull-apart-free', name: 'Shoulder blade squeezes', muscles: ['upper back', 'rear delts', 'lats'], cues: ['Pull your shoulder blades together', 'Do not shrug'] },
  { id: 'torso-twist', name: 'Standing torso twists', muscles: ['core', 'lats'], cues: ['Turn from your middle', 'Keep your hips facing forward'] },
  { id: 'leg-swings', name: 'Leg swings', muscles: ['hamstrings', 'quads', 'glutes'], cues: ['Hold something steady', 'Swing front to back, easy'] },
  { id: 'hip-circles', name: 'Hip circles', muscles: ['glutes', 'quads', 'hamstrings'], cues: ['Big slow circles', 'Both directions'] },
  { id: 'cat-cow', name: 'Cat and cow', muscles: ['core', 'lats', 'upper back'], cues: ['Round, then arch your back', 'Move slowly with your breath'] },
  { id: 'ankle-rocks', name: 'Ankle rocks', muscles: ['calves', 'quads'], cues: ['Knee over your toes', 'Heel stays down'] },
  { id: 'wrist-circles', name: 'Wrist and elbow circles', muscles: ['biceps', 'triceps', 'forearms'], cues: ['Small slow circles', 'Both directions'] },
]

/** Cool-down stretches held 10 to 30 seconds. We never claim they cut soreness. */
export const STRETCHES: MoveDef[] = [
  { id: 'st-chest', name: 'Doorway chest stretch', muscles: ['chest', 'shoulders'], cues: ['Forearm on the frame, step through', 'Stop if it pinches'] },
  { id: 'st-lats', name: 'Hanging or kneeling lat stretch', muscles: ['lats', 'upper back'], cues: ['Reach long, sit back', 'Breathe slowly'] },
  { id: 'st-shoulder', name: 'Cross-body shoulder stretch', muscles: ['shoulders', 'rear delts', 'traps'], cues: ['Arm across your chest', 'Keep your shoulder down'] },
  { id: 'st-triceps', name: 'Overhead triceps stretch', muscles: ['triceps'], cues: ['Elbow up by your ear', 'Gentle pull only'] },
  { id: 'st-biceps', name: 'Arm-behind biceps stretch', muscles: ['biceps', 'forearms'], cues: ['Palm on a wall, turn away', 'Easy stretch only'] },
  { id: 'st-quads', name: 'Standing quad stretch', muscles: ['quads'], cues: ['Heel to glute', 'Knees together'] },
  { id: 'st-hamstrings', name: 'Hamstring stretch', muscles: ['hamstrings'], cues: ['Heel out, hinge forward', 'Keep your back long'] },
  { id: 'st-glutes', name: 'Figure-four glute stretch', muscles: ['glutes'], cues: ['Ankle on opposite knee', 'Sit back gently'] },
  { id: 'st-calves', name: 'Wall calf stretch', muscles: ['calves'], cues: ['Back heel stays down', 'Lean into the wall'] },
  { id: 'st-core', name: 'Cobra stretch', muscles: ['core'], cues: ['Press up gently', 'Stop if your back pinches'] },
]
