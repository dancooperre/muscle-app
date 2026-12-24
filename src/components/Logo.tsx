import type { ReactNode } from 'react'
import mark from '../assets/logo-mark-v2.png'
import type { SeasonId } from '../data/holidays'
import { useFestive } from '../lib/festive'

/** What the logo wears during a holiday look (Dan, December 24, 2026). The logo itself never changes. Drawn on 40 x 40, the logo fills 6 to 40. */
const WEARS: Record<SeasonId, ReactNode> = {
  christmas: <g transform="rotate(-16 12 9)"><path d="M1 11C1 2 8-4 17-3c5 1 7 4 7 8l-3 1c0-2-1-3-2-3l1 8Z" fill="#e23b3b" /><path d="M13-3c4 1 6 6 7 14h-6c1-6 0-10-1-14Z" fill="#b91f2b" /><rect x="-2" y="8" width="25" height="6.5" rx="3.2" fill="#fff" /><circle cx="22.5" cy="6" r="3.4" fill="#fff" /></g>,
  winter: <g transform="rotate(-14 12 9)"><path d="M1 11C1 2 5-3 11-3s10 5 10 14Z" fill="#3f8fe0" /><path d="M1.5 6h19" stroke="#fff" strokeWidth="2" strokeDasharray="2.5 2" /><rect x="-1" y="8" width="24" height="6" rx="3" fill="#dcecff" /><circle cx="11" cy="-4" r="3.6" fill="#fff" /></g>,
  newyear: <g transform="rotate(-20 11 9)"><path d="M2 12 11-7l9 19q-9 4-18 0Z" fill="#ffd34d" /><path d="M6 4l9 7M9-2l8 7" stroke="#e0447c" strokeWidth="2.5" /><circle cx="11" cy="-7" r="3" fill="#8fd3ff" /></g>,
  valentine: <><path d="M10 15C0 8-1 3 1 0c2-3 7-2 9 2 2-4 7-5 9-2 2 3 1 8-9 15Z" fill="#ff3f6c" stroke="#fff" strokeWidth="1.5" /><path d="M4 3q0-2 2-2.5" stroke="#ffd0dc" strokeWidth="1.5" fill="none" strokeLinecap="round" /></>,
  easter: <g stroke="#d8cfc7" strokeWidth=".8"><g transform="rotate(-12 14 10)"><ellipse cx="14" cy="0" rx="4.2" ry="10" fill="#fff" /><ellipse cx="14" cy="1" rx="2" ry="7" fill="#ffb3d5" stroke="none" /></g><g transform="rotate(14 27 10)"><ellipse cx="27" cy="0" rx="4.2" ry="10" fill="#fff" /><ellipse cx="27" cy="1" rx="2" ry="7" fill="#ffb3d5" stroke="none" /></g></g>,
  patrick: <g transform="rotate(-14 12 9)"><rect x="3" y="-6" width="17" height="15" rx="2" fill="#1f9d57" /><rect x="3" y="3" width="17" height="4.5" fill="#1c1c22" /><rect x="8.5" y="2.3" width="6" height="6" rx="1" fill="none" stroke="#ffd34d" strokeWidth="1.7" /><rect x="-2" y="8" width="27" height="4" rx="2" fill="#17854a" /></g>,
  july4: <g transform="rotate(-14 12 9)"><rect x="3" y="-8" width="17" height="17" rx="1.5" fill="#fff" /><path d="M5.5-8v11m5.7-11v11m5.6-11v11" stroke="#e23b3b" strokeWidth="2.8" /><rect x="3" y="2.5" width="17" height="6" fill="#2f55c9" /><path d="m11.5 3 .9 1.7 1.9.2-1.4 1.3.4 1.9-1.8-1-1.7 1 .3-1.9-1.3-1.3 1.9-.2Z" fill="#fff" /><rect x="-2" y="8" width="27" height="4" rx="2" fill="#f4f4f5" /></g>,
  halloween: <g transform="rotate(-14 12 9)"><path d="M3 10Q8 2 9-9q6 2 7 5l-3-1q1 9 7 15Z" fill="#5b2f9a" /><path d="M4 7.5q8 3 15 0l1.5 3H2.5Z" fill="#ff9d3f" /><ellipse cx="11.5" cy="11" rx="15" ry="3.2" fill="#5b2f9a" /></g>,
  thanksgiving: <g transform="rotate(-14 12 9)"><path d="M4 9 6-6h12l2 15Z" fill="#3b2a20" /><path d="M4.5 4h15l.6 5H4Z" fill="#c4682a" /><rect x="8.5" y="3" width="6.5" height="6.5" rx="1" fill="none" stroke="#ffd34d" strokeWidth="1.8" /><rect x="-2" y="8.5" width="28" height="4" rx="2" fill="#3b2a20" /></g>,
  spring: <><path d="M4 9Q20 0 36 9" stroke="#3fbf6d" strokeWidth="2.5" fill="none" strokeLinecap="round" />{[[7, 7, '#ff8fc8'], [20, 4, '#ffd34d'], [33, 7, '#b79bff']].map(([x, y, c]) => <g key={x} transform={`translate(${x} ${y})`}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cy="-3" rx="2" ry="3" fill={c as string} transform={`rotate(${a})`} />)}<circle r="1.7" fill="#fff" /></g>)}</>,
  summer: <g transform="rotate(-6 20 12)"><path d="M5 9h30" stroke="#18181c" strokeWidth="2" /><rect x="6" y="8" width="13" height="8.5" rx="3.5" fill="#18181c" stroke="#ffb84d" strokeWidth="1.3" /><rect x="22" y="8" width="13" height="8.5" rx="3.5" fill="#18181c" stroke="#ffb84d" strokeWidth="1.3" /><path d="M9 14l4-4m12 4 4-4" stroke="#fff" strokeWidth="1.3" opacity=".7" /></g>,
  autumn: <g transform="translate(-2 -5) scale(.34) rotate(-14 32 32)"><path d="M32 6l6 11 9-4-2 11 12 1-8 9 5 7-13 0 1 7-10-4-10 4 1-7-13 0 5-7-8-9 12-1-2-11 9 4Z" fill="#f08a2c" stroke="#fff" strokeWidth="4" /><path d="M32 18v41M32 38l11-9M32 38l-11-9" stroke="#8a3a1c" strokeWidth="3" fill="none" /></g>,
}

export default function Logo() {
  const { now } = useFestive()
  if (!now) return <img src={mark} alt="" width={28} height={28} className="size-7 rounded-lg" />
  return (
    <span className="relative -mt-1 block size-10 shrink-0" data-logo={now}>
      <img src={mark} alt="" width={34} height={34} className="absolute bottom-0 right-0 size-[85%] rounded-lg" />
      <svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0 size-full overflow-visible drop-shadow-[0_1px_1px_rgb(0_0_0/.5)]">{WEARS[now]}</svg>
    </span>
  )
}
