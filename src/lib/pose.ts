import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import type { Frame } from './form'

/**
 * Follows the body in a picture, on the phone itself. The pictures are never saved or sent. The reader (about 24 MB)
 * comes from our own site the first time. The library would also send usage counts to its maker: vite.config.ts takes that
 * out when the app is built, and a phone test (e2e/phone.spec.ts) checks that nothing leaves the phone.
 */
const at = (p: string) => new URL(`${import.meta.env.BASE_URL}pose/${p}`, document.baseURI).href
export interface Follower { /** ms must always go up */ see: (v: HTMLVideoElement, ms: number) => Frame | undefined; close: () => void }

export async function openFollower(): Promise<Follower> {
  const { FilesetResolver, PoseLandmarker: Pose } = await import('@mediapipe/tasks-vision')
  const files = await FilesetResolver.forVisionTasks(at('').replace(/\/$/, ''))
  const make = (delegate: 'GPU' | 'CPU') => Pose.createFromOptions(files, { baseOptions: { modelAssetPath: at('pose_landmarker_full.task'), delegate }, runningMode: 'VIDEO', numPoses: 1 })
  // some phones have no graphics chip the reader can use
  const reader: PoseLandmarker = await make('GPU').catch(() => make('CPU'))
  let last = -1, first: number | undefined
  return {
    see: (v, ms) => {
      if (!v.videoWidth) return undefined
      first ??= ms
      last = Math.max(last + 1, Math.round(ms - first))
      const p = reader.detectForVideo(v, last).landmarks[0], wide = v.videoWidth / v.videoHeight
      return p && { t: ms / 1000, p: p.map((q) => ({ x: q.x * wide, y: q.y, v: q.visibility ?? 0 })) }
    },
    close: () => reader.close(),
  }
}

const LINES: [number, number][] = [[11, 12], [23, 24], ...[0, 1].flatMap((k): [number, number][] => [[11 + k, 13 + k], [13 + k, 15 + k], [11 + k, 23 + k], [23 + k, 25 + k], [25 + k, 27 + k]])]
/** Draws the lines of the body, and a ring around the place to look at. */
export function draw(c: HTMLCanvasElement, f: Frame | undefined, ring?: number): void {
  const x = c.getContext('2d')
  if (!x || !f) return
  const css = getComputedStyle(document.documentElement), accent = css.getPropertyValue('--color-accent').trim() || 'lime', bad = css.getPropertyValue('--color-danger').trim() || 'red'
  const s = c.height, w = Math.max(2, s / 130), to = (i: number): [number, number] => [f.p[i].x * s, f.p[i].y * s]
  x.lineWidth = w; x.lineCap = 'round'; x.strokeStyle = accent
  for (const [a, b] of LINES) if (Math.min(f.p[a].v, f.p[b].v) >= 0.5) { x.beginPath(); x.moveTo(...to(a)); x.lineTo(...to(b)); x.stroke() }
  if (ring !== undefined) { x.strokeStyle = bad; x.lineWidth = w * 1.6; x.beginPath(); x.arc(...to(ring), s / 14, 0, Math.PI * 2); x.stroke() }
}
