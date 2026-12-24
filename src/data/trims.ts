import type { SeasonId } from './holidays'

// What sits on the top edge of every card during a holiday look: snow, grass, a cobweb. One small drawing each, used as a CSS background.
// `row`: over the whole edge. Without it, one in the right corner.
type Trim = { w: number; h: number; up: number; row?: boolean; svg: string }
const flower = (x: number, y: number, c: string) => `<g transform='translate(${x} ${y})'>${[0, 72, 144, 216, 288].map((a) => `<ellipse cy='-2.6' rx='1.7' ry='2.5' fill='${c}' transform='rotate(${a})'/>`).join('')}<circle r='1.4' fill='#ffe28a'/></g>`
const leaf = (x: number, y: number, s: number, c: string, r: number) => `<path transform='translate(${x} ${y}) rotate(${r}) scale(${s})' fill='${c}' stroke='#8a3a1c' stroke-width='.08' d='M0-1.2L.3-.6.8-.8.7-.2 1.2 0 .6.4.7.9.1.7 0 1.3-.1.7-.7.9-.6.4-1.2 0-.7-.2-.8-.8-.3-.6Z'/>`
const heart = (x: number, y: number, s: number, c: string) => `<path transform='translate(${x} ${y}) scale(${s})' fill='${c}' d='M0 1C-1.6 0-1.2-1.1-.5-1 0-.9 0-.5 0-.4 0-.5 0-.9.5-1 1.2-1.1 1.6 0 0 1Z'/>`
const SNOW: Trim = { w: 130, h: 20, up: 10, row: true, svg: `<path d='M-3 4H0Q30-2 65 2T130 4h3V11h-3q-6 5-12 1t-13 2q-7 6-13 0t-14 0q-8 7-15-1t-13 1q-6 5-12 0t-13 1q-8 5-14-1T0 11h-3Z' fill='#fff'/><path d='M0 11q5 3 11 3 6 6 14 1 7-6 13-1 6 5 12 0t13-1q7 8 15 1 8-5 14 0 6 6 13 0t13-2q6 4 12-1' fill='none' stroke='#b9cfe9' stroke-width='1'/>` }
const LEAVES: Trim = { w: 58, h: 30, up: 16, svg: leaf(12, 18, 9, '#ffc04a', -30) + leaf(44, 17, 10, '#d9531e', 25) + leaf(28, 14, 11, '#f08a2c', 5) }
export const TRIMS: Record<SeasonId, Trim> = {
  christmas: SNOW, winter: SNOW,
  newyear: { w: 60, h: 28, up: 14, svg: [[14, 16, 9, '#ffd34d'], [34, 11, 11, '#ffe99a'], [50, 19, 6, '#8fd3ff']].map(([x, y, s, c]) => `<path transform='translate(${x} ${y}) scale(${s})' fill='${c}' d='M0-1Q.12-.12 1 0 .12.12 0 1-.12.12-1 0-.12-.12 0-1Z'/>`).join('') },
  valentine: { w: 56, h: 28, up: 14, svg: heart(12, 17, 7, '#ff8fb8') + heart(44, 18, 6, '#ff8fb8') + heart(28, 13, 10, '#ff3f6c') },
  easter: { w: 84, h: 14, up: 11, row: true, svg: `<path d='M0 14V10l3-6 2 6 4-8 1 8 5-6 0 7 6-9 1 9 5-6 1 6 5-8 2 8 5-6 1 6 6-9 0 9 5-6 2 6 4-8 2 8 5-6 2 6 4-8 2 8 5-6 2 6V14Z' fill='#4fb86c'/>${flower(22, 6, '#ff9ccb')}${flower(64, 6, '#c3a1ff')}` },
  spring: { w: 84, h: 14, up: 11, row: true, svg: `<path d='M0 14V10l3-6 2 6 4-8 1 8 5-6 0 7 6-9 1 9 5-6 1 6 5-8 2 8 5-6 1 6 6-9 0 9 5-6 2 6 4-8 2 8 5-6 2 6 4-8 2 8 5-6 2 6V14Z' fill='#3fae5f'/>${flower(14, 6, '#ff8fc8')}${flower(48, 5, '#fff')}${flower(72, 7, '#ffd34d')}` },
  patrick: { w: 50, h: 30, up: 15, svg: [[15, 17, 8, '#2fc06d'], [35, 14, 10, '#1f9d57']].map(([x, y, s, c]) => `<g transform='translate(${x} ${y}) scale(${s})' fill='${c}'><circle cx='-.45' cy='-.45' r='.5'/><circle cx='.45' cy='-.45' r='.5'/><circle cx='-.45' cy='.4' r='.5'/><circle cx='.45' cy='.4' r='.5'/><path d='M-.1 0h.2L.35 1.3H.1Z'/></g>`).join('') },
  july4: { w: 66, h: 14, up: 1, row: true, svg: `<path d='M0 1h66' stroke='#f4f4f5' stroke-width='1.5'/><path d='M2 1h18L11 13Z' fill='#e23b3b'/><path d='M24 1h18L33 13Z' fill='#fff' stroke='#9fb4e8' stroke-width='.7'/><path d='M46 1h18L55 13Z' fill='#3f6fe0'/>` },
  halloween: { w: 46, h: 46, up: 1, svg: `<g fill='none' stroke='#b9a5d6' stroke-width='1' opacity='.75'><path d='M46 1 6 5M46 1 14 26M46 1 34 42M46 1 45 46'/><path d='M34 2q1 5 3 6 3 3 5 3 2 1 4 0M23 3q2 8 6 11 4 6 9 7 4 2 8 0M12 5q3 11 9 15 6 9 14 11 6 3 11 0'/></g><path d='M22 20v12' stroke='#b9a5d6' stroke-width='.8'/><circle cx='22' cy='34' r='3' fill='#2b1240' stroke='#b9a5d6' stroke-width='.8'/><path d='M19 32l-3-2m3 4h-4m4 2-3 2m9-6 3-2m-3 4h4m-4 2 3 2' stroke='#b9a5d6' stroke-width='.9'/>` },
  thanksgiving: LEAVES, autumn: LEAVES,
  summer: { w: 60, h: 14, up: 6, row: true, svg: `<path d='M0 8q7.5-7 15 0t15 0 15 0 15 0V11q-7.5 5-15 0t-15 0-15 0-15 0Z' fill='#5fc6ee'/><path d='M0 8q7.5-7 15 0t15 0 15 0 15 0' fill='none' stroke='#fff' stroke-width='1.5' opacity='.8'/>` },
}
/** The CSS variables `.card::before` uses, see index.css. */
export function trimCss(id: SeasonId | undefined): Record<string, string | undefined> {
  const t = id && TRIMS[id]
  return {
    '--trim': t && `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${t.w}' height='${t.h}' viewBox='0 0 ${t.w} ${t.h}'>${t.svg}</svg>`)}")`,
    '--trim-h': t && `${t.h}px`, '--trim-w': t && `${t.w}px`, '--trim-top': t && `${-t.up}px`, '--trim-repeat': t && (t.row ? 'round no-repeat' : 'no-repeat'),
  }
}
