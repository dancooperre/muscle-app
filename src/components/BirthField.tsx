import { useState } from 'react'
import { readBirth } from '../lib/age'
import { ymd } from '../lib/week'
import { inputCls } from './ui'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WHY = {
  empty: '',
  wrong: 'That date does not look right. Please check it.',
  young: 'This app is for ages 13 and up, so we cannot make you a plan yet. A parent, coach or doctor can help you get strong safely. We did not save anything.',
}
/** Month, day and year. Starts empty: a filled-in date would push people toward an age. */
export default function BirthField({ initial, onChange }: { initial?: string; onChange: (birth: string | undefined) => void }) {
  const [y0, m0, d0] = initial?.split('-') ?? ['', '', '']
  const [v, setV] = useState({ month: m0 && String(Number(m0)), day: d0 && String(Number(d0)), year: y0 })
  const r = readBirth(v.month, v.day, v.year, ymd(new Date()))
  const put = (p: Partial<typeof v>) => {
    const n = { ...v, ...p }, x = readBirth(n.month, n.day, n.year, ymd(new Date()))
    setV(n)
    onChange(x.ok ? x.birth : undefined)
  }
  const digits = (s: string, len: number) => s.replace(/\D/g, '').slice(0, len)
  return (
    <div role="group" aria-label="Your birth date">
      <div className="flex flex-wrap gap-2">
        <select aria-label="Month" autoComplete="bday-month" className={`${inputCls} w-auto! min-w-[8.5rem] flex-[2]`} value={v.month} onChange={(e) => put({ month: e.target.value })}>
          <option value="">Month</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <input aria-label="Day" placeholder="Day" inputMode="numeric" autoComplete="bday-day" className={`${inputCls} w-auto! min-w-16 flex-1`} size={2} value={v.day} onChange={(e) => put({ day: digits(e.target.value, 2) })} />
        <input aria-label="Year" placeholder="Year" inputMode="numeric" autoComplete="bday-year" className={`${inputCls} w-auto! min-w-20 flex-1`} size={4} value={v.year} onChange={(e) => put({ year: digits(e.target.value, 4) })} />
      </div>
      <p role="status" className="text-sm">{!r.ok && WHY[r.why] && <span className="mt-2 block">{WHY[r.why]}</span>}</p>
    </div>
  )
}
