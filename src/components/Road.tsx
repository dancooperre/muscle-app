import { nickFor } from '../data/badgeart'
import { sectionTitle, type Section, type Stop } from '../lib/timeline'
import { parseYmd } from '../lib/week'
import { Medal } from './badges'
import Icon from './Icon'
import { cx } from './ui'

const when = (d: string) => parseYmd(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
const PIC = { small: 'size-16', medium: 'size-20', big: 'size-36' }

/** One section of the road, from top to bottom. Small badges sit left and right of the line, big ones on it. */
export default function Road({ section }: { section: Section }) {
  const { stops } = section, next = stops.findIndex((s) => !s.got)
  return (
    <ol aria-label={section.title} className="relative">
      <li className="flex justify-center"><span className="rounded-full bg-accent px-4 py-1.5 text-sm font-bold text-accent-ink">{section.from ? `Year ${section.from}` : 'Day 1'}</span></li>
      {stops.map((s, k) => (
        <li key={s.id}>
          {k === next && <><Line on /><p className="flex justify-center"><span className="inline-flex items-center gap-1.5 rounded-full border-2 border-accent bg-bg px-3 py-1 text-sm font-bold text-accent"><Icon name="flame" size={16} />You are here</span></p></>}
          <Line on={s.got} />
          {s.size === 'big' ? <Big s={s} /> : <Small s={s} left={k % 2 === 0} />}
        </li>
      ))}
    </ol>
  )
}
const Line = ({ on }: { on: boolean }) => <span aria-hidden className={cx('mx-auto block h-7 w-1.5', on ? 'bg-accent' : 'bg-line')} />
const Words = ({ s }: { s: Stop }) => (
  <>
    <span className={cx('block font-bold leading-tight', s.size === 'big' && 'text-xl font-extrabold')}>{s.name}</span>
    {nickFor(s.id) && <span className="block text-sm text-muted">{nickFor(s.id)}</span>}
    <span className={cx('block text-xs', s.got ? 'text-accent' : 'text-muted')}>{s.got && s.date ? when(s.date) : 'Still ahead'}</span>
  </>
)
const Big = ({ s }: { s: Stop }) => <div className="text-center"><Medal badge={s} locked={!s.got} className={cx('mx-auto', PIC.big)} /><Words s={s} /></div>
function Small({ s, left }: { s: Stop; left: boolean }) {
  const pic = <Medal badge={s} locked={!s.got} className={PIC[s.size]} />
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center">
      <span className={cx('min-w-0', left ? 'flex justify-end' : 'pr-2 text-right')}>{left ? pic : <Words s={s} />}</span>
      <span aria-hidden className={cx('mx-1 block h-full min-h-16 w-1.5', s.got ? 'bg-accent' : 'bg-line')} />
      <span className={cx('min-w-0', left ? 'pl-2' : 'flex justify-start')}>{left ? <Words s={s} /> : pic}</span>
    </div>
  )
}

/** The section after this one, so people know the road goes on. */
export const NextUp = ({ k }: { k: number }) => (
  <p className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line p-3 text-center text-sm text-muted"><Icon name="lock" size={16} />{sectionTitle(k)} opens when you get there.</p>
)
