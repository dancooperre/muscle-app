import { getExercise } from '../data/exercises'
import type { Rating } from '../lib/progress'
import type { TestAsk, TryAnswer } from '../lib/strength'
import { cx } from './ui'

const FELT: [Rating, string, string][] = [['easy', 'Easy', 'Go a bit heavier for the next one'], ['ideal', 'Just right', 'Keep the next weight'], ['hard', 'Hard', 'Go a bit lighter for the next one']]
const LEFT: [number, string, string][] = [[0, '0', 'That was my limit'], [1, '1', 'One more clean rep'], [2, '2', 'Two more clean reps'], [3, '3 or more', 'Plenty left']]

const TRY: [TryAnswer, string, string][] = [['easy', 'Yes, easily', 'Try once more, about 10% heavier'], ['more', 'Yes, with a little left', 'Try once more, one small step up'], ['max', 'Yes, that was my max', 'We save it'], ['miss', 'No, or my form broke', 'No problem. Your last clean rep counts']]

/** The questions while finding a max. `small` is the version inside the exercise card. */
export default function TestPrompt({ exId, ask, small, onFelt, onLeft }: { exId: string; ask: TestAsk; small?: boolean; onFelt: (r: Rating) => void; onLeft: (n: number | TryAnswer) => void }) {
  const title = ask === 'felt' ? 'How did that last lighter set feel?' : ask === 'max' ? 'Did you lift it once, with clean form?' : 'How many more clean reps could you have done?'
  const btn = cx('rounded-2xl border border-line px-4 py-2 text-left active:scale-[.99]', small ? 'min-h-12 bg-surface2' : 'min-h-16 bg-surface')
  const row = (key: string | number, label: string, hint: string, go: () => void) => (
    <button key={key} className={btn} onClick={go}><span className={cx('block font-bold', !small && 'text-xl')}>{label}</span><span className="text-sm text-muted">{hint}</span></button>
  )
  return (
    <div>
      {small ? <p className="mt-3 text-sm font-semibold">{title}</p> : <><h1 className="text-3xl font-extrabold">{getExercise(exId).name}</h1><p className="mt-1 text-lg text-muted">{title}</p></>}
      <div className="mt-3 grid gap-2" role="group" aria-label={title}>
        {ask === 'felt' ? FELT.map(([v, l, h]) => row(v, l, h, () => onFelt(v))) : ask === 'max' ? TRY.map(([v, l, h]) => row(v, l, h, () => onLeft(v))) : LEFT.map(([v, l, h]) => row(v, l, h, () => onLeft(v)))}
      </div>
    </div>
  )
}
