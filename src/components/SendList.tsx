import { STORES } from '../data/stores'
import { listText, type ShopItem } from '../lib/food'
import { toast } from '../lib/toast'
import { useStore } from '../store'
import Icon from './Icon'
import { Button, Card } from './ui'

/** Send the list to someone, or take it along to a store. `buy` is what is still open, `home` what they may have. */
export default function SendList({ buy, home }: { buy: ShopItem[]; home: ShopItem[] }) {
  const units = useStore((s) => s.units), text = listText(buy, home, units)
  const copy = async (): Promise<boolean> => { try { await navigator.clipboard.writeText(text); return true } catch { return false } }
  const say = (ok: boolean, more = '') => toast(ok ? `Your list is copied.${more}` : 'Your phone did not let us copy the list.')
  const share = async () => {
    if (typeof navigator.share !== 'function') return say(await copy(), ' Paste it into a message.')
    // closing the share screen is not a mistake
    try { await navigator.share({ title: 'Shopping list', text }) } catch (e) { if ((e as Error).name !== 'AbortError') say(await copy(), ' Paste it into a message.') }
  }
  if (!buy.length && !home.length) return null
  return (
    <Card help="send-list">
      <h2 className="text-lg font-bold leading-snug">Send my list</h2>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2"><Button onClick={() => void share()}>Share</Button><Button variant="secondary" onClick={() => void copy().then((ok) => say(ok, ' Paste it anywhere.'))}>Copy</Button></div>
      <h3 className="mt-4 font-bold">Order from a store</h3>
      <p className="mt-1 text-sm text-muted">This copies your list and opens the store. You add the food there yourself, because we can not fill a cart for you.</p>
      <div className="mt-2 flex flex-wrap gap-2">{STORES.map((s) => <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" onClick={() => void copy()} className="inline-flex min-h-11 items-center gap-1.5 rounded-2xl border border-line bg-surface2 px-4 text-sm font-semibold">{s.name}<Icon name="chevron" size={16} /></a>)}</div>
      <p className="mt-3 text-xs text-muted">We send these stores nothing, and we earn nothing when you buy.</p>
    </Card>
  )
}
