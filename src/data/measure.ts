import type { PartId } from '../lib/daycheck'

export type Spot = PartId | 'waist'
const SNUG = 'Keep the tape level and snug, but do not press it in.'
const TWICE = 'Measure twice and use the middle of the two.'
/** Where the tape goes and how. `tape` is the ring on the figure: middle x, y and half its width (the figure is 100 by 200). */
export const MEASURE: Record<Spot, { where: string; tape: [number, number, number]; steps: string[] }> = {
  waist: { where: 'around your waist, at the belly button', tape: [50, 90, 19], steps: ['Stand tall with a bare belly. Relax, do not suck it in.', 'Put the tape around you at your belly button.', 'Breathe out normally, then read it.', SNUG, TWICE] },
  chest: { where: 'around your chest, at the nipples', tape: [50, 56, 25], steps: ['Put the tape around you at nipple height, under your armpits.', 'Let your arms hang down again.', 'Breathe out normally, then read it.', SNUG, TWICE] },
  arm: { where: 'around the thickest part of your upper arm', tape: [18, 61, 8], steps: ['Use the same arm every time.', 'Bend your elbow and flex.', 'Put the tape around the thickest part.', SNUG, TWICE] },
  thigh: { where: 'around the thickest part of your thigh', tape: [40, 120, 11], steps: ['Stand with your weight on both feet. Use the same leg every time.', 'Put the tape around the thickest part, just under your bottom.', 'Keep your leg relaxed.', SNUG, TWICE] },
  hips: { where: 'around your hips, at the widest part of your bottom', tape: [50, 105, 22], steps: ['Stand with your feet together.', 'Put the tape around the widest part of your bottom.', 'Check in a mirror that it is level at the back.', SNUG, TWICE] },
  calf: { where: 'around the thickest part of your calf', tape: [40, 160, 8], steps: ['Stand with your weight on both feet. Use the same leg every time.', 'Move the tape up and down until you find the thickest part.', 'Read it there.', SNUG, TWICE] },
  shoulders: { where: 'around your shoulders, at the widest part', tape: [50, 45, 37], steps: ['Ask someone to help, or use a mirror.', 'Let your arms hang down.', 'Put the tape around the widest part, over both upper arms.', SNUG, TWICE] },
}
