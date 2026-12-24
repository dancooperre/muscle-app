import { useEffect, useState, type CSSProperties } from 'react'
import { SKY, type SeasonId } from '../data/holidays'
import { season } from '../lib/holidays'
import { useFestive } from '../lib/festive'
import Sticker from './Sticker'

const BULBS = ['#ff5d5d', '#ffd34d', '#4fe08a', '#6cb8ff', '#ff8fc8']
const mix = (c: string, part: number) => `color-mix(in srgb, ${c} ${Math.round(part * 100)}%, var(--color-bg))`
const GROUND = {
  hills: ['M0 70Q90 20 200 60T390 40V160H0Z', 'M0 105Q120 60 230 100T390 85V160H0Z'],
  snow: ['M0 80Q80 40 170 70T390 45V160H0Z', 'M0 115Q130 75 250 108T390 95V160H0Z'],
  sea: ['M0 78q24-14 49 0t49 0 49 0 49 0 49 0 49 0 49 0 49 0V160H0Z', 'M0 108q24-14 49 0t49 0 49 0 49 0 49 0 49 0 49 0 49 0V160H0Z'],
  city: ['M0 90h26V50h30v30h22V30h28v45h30V58h34v30h24V22h26v50h30V44h32v40h28V60h30v28h26V48h30v40h24V160H0Z', 'M0 118h40V96h36v20h44V88h40v26h50V98h44v18h46V90h40v24h50V160H0Z'],
}
/** Where the faded stickers sit, in % of the screen. Away from each other, so it stays calm. */
const SPOTS: [number, number, number][] = [[4, 16, 64], [74, 24, 80], [30, 38, 56], [80, 52, 60], [6, 60, 84], [52, 70, 60]]
/** The background of the look, behind everything on the page. */
function Scene({ id }: { id: SeasonId }) {
  const s = season(id), [far, near] = GROUND[s.ground]
  return (
    <div className="fixed inset-0 -z-10 overflow-hidden" style={{ background: `linear-gradient(${mix(s.sky, SKY)}, ${mix(s.sky, SKY / 3)} 70%)` }}>
      {SPOTS.map(([x, y, size], i) => <span key={i} className="absolute opacity-[.13]" style={{ left: `${x}%`, top: `${y}%` }}><Sticker id={s.hang[i % 3]} size={size} tilt={i % 2 ? 12 : -10} /></span>)}
      <svg viewBox="0 0 390 160" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-44 w-full"><path d={far} fill={mix(s.sky, SKY * 0.8)} /><path d={near} fill={mix(s.ground === 'snow' ? '#dfeaff' : s.sky, SKY)} /></svg>
    </div>
  )
}
let fell: SeasonId | undefined // once every time the app opens

/** The string along the top of every page, and a little that falls once. Only for show: no taps, nothing read out. */
export default function Festive() {
  const { now } = useFestive()
  const [fall, setFall] = useState<SeasonId>()
  useEffect(() => {
    if (!now || fell === now) return
    fell = now; setFall(now)
    const t = setTimeout(() => setFall(undefined), 9000)
    return () => clearTimeout(t)
  }, [now])
  if (!now) return null
  const s = season(now), lights = now === 'christmas' || now === 'newyear'
  return (
    <div aria-hidden data-festive={now} className="pointer-events-none">
      <Scene id={now} />
      <div className="relative mx-auto h-9 max-w-md overflow-hidden pt-[env(safe-area-inset-top)] box-content md:max-w-3xl">
        <svg viewBox="0 0 390 36" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-9 w-full"><path d="M0 2Q39 20 78 6T156 6 234 6 312 6 390 2" fill="none" stroke="var(--color-muted)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>
        <div className="absolute inset-x-0 bottom-0 flex h-9 items-end justify-between px-3">
          {s.hang.flatMap((id, i) => [
            <Sticker key={i} id={id} size={28} tilt={i % 2 ? 8 : -8} className="hang" />,
            ...(i < s.hang.length - 1 ? [<span key={`b${i}`} className={`mb-3 size-2 rounded-full ${lights ? 'bulb' : ''}`} style={{ background: lights ? BULBS[i % 5] : s.fall[i % s.fall.length], animationDelay: `${i * 0.4}s` }} />] : []),
          ])}
        </div>
      </div>
      {fall === now && <div className="confetti fixed inset-0 z-40 overflow-hidden">{Array.from({ length: 22 }, (_, i) => (
        <i key={i} className={s.ground === 'snow' || now === 'easter' ? 'rounded-full' : 'rounded-sm'} style={{ left: `${(i * 37) % 100}%`, width: 5 + (i % 4) * 2, height: 5 + (i % 4) * 2, background: s.fall[i % s.fall.length], animationDuration: `${5 + (i % 5) * 0.7}s`, animationDelay: `${(i % 7) * 0.25}s`, '--drift': `${((i * 13) % 60) - 30}px`, '--spin': `${(i * 47) % 360}deg` } as CSSProperties} />
      ))}</div>}
    </div>
  )
}
