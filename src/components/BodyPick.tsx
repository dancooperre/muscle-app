import { useState, type PointerEvent } from 'react'
import { cx } from './ui'

// Our own drawing of a body, front and back. Half of it is drawn, the other half is its mirror. One figure is 200 wide and 400 high.
const SHAPE = 'M100 50L89 50Q90 62 77 67Q56 71 51 88Q44 104 44 124Q40 138 36 158L29 190Q25 200 29 209Q36 214 40 202L45 192Q55 168 58 146L63 126Q67 150 70 168Q70 182 66 198Q60 224 64 256Q66 276 69 288Q64 306 68 328L74 366Q70 376 65 384L89 384L88 366Q94 332 91 302L93 284Q98 250 100 212Z'
const FRONT: [string, string][] = [
  ['shoulders', 'M76 71Q57 74 53 91Q51 103 57 107Q65 91 79 81Z'],
  ['chest', 'M98 80L82 82Q69 91 64 106Q68 121 83 121Q95 119 98 113Z'],
  ['biceps', 'M54 110Q47 127 48 144Q54 150 57 138Q62 122 60 111Z'],
  ['biceps', 'M44 150Q37 168 34 189L42 191Q53 168 56 149Q50 155 44 150Z'],
  ['core', 'M98 122L85 124L84 139L98 138ZM98 141L84 142L83 156L98 156ZM98 159L83 159L83 176Q89 194 98 199Z'],
  ['core', 'M81 125L68 123Q71 150 73 170L80 178Q79 150 81 125Z'],
  ['quads', 'M71 199Q62 226 66 258Q74 275 84 268Q96 240 97 214Q84 207 71 199Z'],
  ['calves', 'M69 293Q66 310 71 330L77 348Q80 320 78 294ZM81 295Q83 320 81 344Q91 320 88 295Z'],
]
const BACK: [string, string][] = [
  ['back', 'M98 56L91 60Q86 68 79 73Q90 92 98 118Z'],
  ['shoulders', 'M76 73Q57 75 53 91Q51 103 57 107Q66 96 83 86Z'],
  ['back', 'M98 122Q90 100 84 90Q68 98 65 110Q69 140 83 162L98 172Z'],
  ['triceps', 'M54 110Q46 127 47 145Q54 151 58 138Q62 122 61 111Z'],
  ['biceps', 'M44 150Q37 168 34 189L42 191Q53 168 56 150Q50 155 44 150Z'],
  ['core', 'M98 176L83 166Q78 176 76 184L98 190Z'],
  ['glutes', 'M98 194L76 188Q64 204 67 221Q80 233 98 225Z'],
  ['hamstrings', 'M67 227Q63 248 69 276L88 276Q96 252 97 231Q80 238 67 227Z'],
  ['calves', 'M69 290Q63 310 72 332Q80 338 86 330Q93 308 89 290Z'],
]
/** The middle of each muscle, on the left half. A tap next to a small muscle still counts for the closest one. */
const NEAR: Record<'front' | 'back', [string, number, number][]> = {
  front: [['shoulders', 62, 88], ['chest', 82, 101], ['biceps', 53, 128], ['biceps', 44, 170], ['core', 92, 130], ['core', 88, 160], ['core', 92, 185], ['quads', 80, 225], ['quads', 78, 255], ['calves', 78, 315]],
  back: [['back', 92, 75], ['shoulders', 62, 90], ['back', 80, 120], ['back', 88, 145], ['triceps', 53, 128], ['biceps', 44, 170], ['core', 90, 179], ['glutes', 82, 208], ['hamstrings', 80, 252], ['calves', 78, 310]],
}
/** Which muscle is closest to this place on a figure. Nothing when the tap is next to the body. */
export function muscleAt(side: 'front' | 'back', x: number, y: number): string | undefined {
  const left = x > 100 ? 200 - x : x
  const best = NEAR[side].map(([id, a, b]) => ({ id, d: Math.hypot(a - left, b - y) })).sort((a, b) => a.d - b.d)[0]
  return best.d <= 42 ? best.id : undefined
}

/** Tap a muscle on the body to see its exercises. Screen readers use the buttons under it, which do the same. */
export default function BodyPick({ onPick }: { onPick: (id: string) => void }) {
  const [hot, setHot] = useState<string>()
  const find = (side: 'front' | 'back') => (e: PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>) => {
    const on = (e.target as Element).getAttribute('data-m'), r = e.currentTarget.getBoundingClientRect(), k = 380 / r.height
    return on ?? muscleAt(side, 100 + (e.clientX - r.left - r.width / 2) * k, 8 + (e.clientY - r.top) * k)
  }
  return (
    <div aria-hidden className="grid grid-cols-2 rounded-3xl border border-line bg-surface p-2" data-body>
      {(['front', 'back'] as const).map((side) => (
        <div key={side}>
          <svg viewBox="15 8 170 380" className="mx-auto block h-72 w-full cursor-pointer touch-manipulation select-none" onPointerDown={(e) => setHot(find(side)(e))} onPointerUp={() => setHot(undefined)} onPointerCancel={() => setHot(undefined)} onPointerLeave={() => setHot(undefined)}
            onClick={(e) => { const id = find(side)(e); if (id) onPick(id) }}>
            <ellipse cx="100" cy="30" rx="15" ry="19" className="fill-line" />
            {[undefined, 'translate(200 0) scale(-1 1)'].map((t) => (
              <g key={t ?? 'l'} transform={t}>
                <path d={SHAPE} className="fill-line" />
                {(side === 'front' ? FRONT : BACK).map(([id, d]) => <path key={d} data-m={id} d={d} strokeWidth="1.5" className={cx('stroke-surface', hot === id ? 'fill-accent' : 'fill-muted')} />)}
              </g>
            ))}
          </svg>
          <p className="text-center text-xs font-semibold text-muted">{side === 'front' ? 'Front' : 'Back'}</p>
        </div>
      ))}
    </div>
  )
}
