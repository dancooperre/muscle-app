import type { Muscle } from './exercises'
import type { Need } from './gear'

/** Warm-up and cool-down moves. These are timed, never logged as working sets. */
export interface MoveDef { id: string; name: string; /** equipment it needs; empty means none */ needs: Need[]; cues: string[]; muscles?: Muscle[] }

/** Easy cardio for the warm-up, best first. The last one needs nothing, so it always works. */
export const EASY_CARDIO: MoveDef[] = [
  { id: 'cardio-bike', name: 'Easy bike', needs: ['bike'], cues: ['Easy pace, you can talk', 'Get a little warm'] },
  { id: 'cardio-row', name: 'Easy rowing machine', needs: ['rower'], cues: ['Long, smooth strokes', 'Light effort'] },
  { id: 'cardio-elliptical', name: 'Easy elliptical', needs: ['elliptical'], cues: ['Easy pace, you can talk', 'Stand tall'] },
  { id: 'cardio-treadmill', name: 'Brisk treadmill walk', needs: ['treadmill'], cues: ['Fast walk, no running', 'Swing your arms'] },
  { id: 'cardio-stairs', name: 'Easy stair climber', needs: ['stairs'], cues: ['Slow steps', 'Do not lean on the rails'] },
  { id: 'cardio-march', name: 'March on the spot', needs: [], cues: ['Lift your knees', 'Swing your arms'] },
]
/** Easy cardio for the cool-down, best first. */
export const COOL_CARDIO: MoveDef[] = [
  { id: 'cool-bike', name: 'Slow bike', needs: ['bike'], cues: ['Very easy pace', 'Let your breathing settle'] },
  { id: 'cool-treadmill', name: 'Slow treadmill walk', needs: ['treadmill'], cues: ['Easy steps', 'Let your breathing settle'] },
  { id: 'cool-walk', name: 'Slow walk', needs: [], cues: ['Easy steps', 'Let your breathing settle'] },
]

/** Moving (dynamic) stretches, chosen by what the day trains. */
export const MOBILITY: MoveDef[] = [
  { id: 'arm-circles', name: 'Arm circles', needs: [], muscles: ['shoulders', 'chest', 'upper back'], cues: ['Start small, grow the circles', 'Keep your ribs down'] },
  { id: 'band-pull-apart-free', name: 'Shoulder blade squeezes', needs: [], muscles: ['upper back', 'rear delts', 'lats'], cues: ['Pull your shoulder blades together', 'Do not shrug'] },
  { id: 'torso-twist', name: 'Standing torso twists', needs: [], muscles: ['core', 'lats'], cues: ['Turn from your middle', 'Keep your hips facing forward'] },
  { id: 'leg-swings', name: 'Leg swings', needs: [], muscles: ['hamstrings', 'quads', 'glutes'], cues: ['Hold something steady', 'Swing front to back, easy'] },
  { id: 'hip-circles', name: 'Hip circles', needs: [], muscles: ['glutes', 'quads', 'hamstrings'], cues: ['Big slow circles', 'Both directions'] },
  { id: 'cat-cow', name: 'Cat and cow', needs: [], muscles: ['core', 'lats', 'upper back'], cues: ['Round, then arch your back', 'Move slowly with your breath'] },
  { id: 'ankle-rocks', name: 'Ankle rocks', needs: [], muscles: ['calves', 'quads'], cues: ['Knee over your toes', 'Heel stays down'] },
  { id: 'wrist-circles', name: 'Wrist and elbow circles', needs: [], muscles: ['biceps', 'triceps', 'forearms'], cues: ['Small slow circles', 'Both directions'] },
]

/** Cool-down stretches held 10 to 30 seconds. We never claim they cut soreness. */
export const STRETCHES: MoveDef[] = [
  { id: 'st-chest', name: 'Doorway chest stretch', needs: [], muscles: ['chest', 'shoulders'], cues: ['Forearm on the frame, step through', 'Stop if it pinches'] },
  { id: 'st-lats', name: 'Kneeling lat stretch', needs: [], muscles: ['lats', 'upper back'], cues: ['Reach long, sit back', 'Breathe slowly'] },
  { id: 'st-shoulder', name: 'Cross-body shoulder stretch', needs: [], muscles: ['shoulders', 'rear delts', 'traps'], cues: ['Arm across your chest', 'Keep your shoulder down'] },
  { id: 'st-triceps', name: 'Overhead triceps stretch', needs: [], muscles: ['triceps'], cues: ['Elbow up by your ear', 'Gentle pull only'] },
  { id: 'st-biceps', name: 'Arm-behind biceps stretch', needs: [], muscles: ['biceps', 'forearms'], cues: ['Palm on a wall, turn away', 'Easy stretch only'] },
  { id: 'st-quads', name: 'Standing quad stretch', needs: [], muscles: ['quads'], cues: ['Heel to glute', 'Knees together'] },
  { id: 'st-hamstrings', name: 'Hamstring stretch', needs: [], muscles: ['hamstrings'], cues: ['Heel out, hinge forward', 'Keep your back long'] },
  { id: 'st-glutes', name: 'Figure-four glute stretch', needs: [], muscles: ['glutes'], cues: ['Ankle on opposite knee', 'Sit back gently'] },
  { id: 'st-calves', name: 'Wall calf stretch', needs: [], muscles: ['calves'], cues: ['Back heel stays down', 'Lean into the wall'] },
  { id: 'st-core', name: 'Cobra stretch', needs: [], muscles: ['core'], cues: ['Press up gently', 'Stop if your back pinches'] },
]
