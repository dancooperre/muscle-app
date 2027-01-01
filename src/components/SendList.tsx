import { STORES, findLink } from '../data/stores'
import { listText, type ShopItem } from '../lib/food'
import { toast } from '../lib/toast'
import { useStore } from '../store'
import { setHome } from '../lib/homestore'
import { storeNamed } from '../lib/findstore'
import { krogerOn } from '../lib/kroger'
import Icon from './Icon'
import { Button, Card, LinkButton, cx } from './ui'

/** Send the list to someone, or take it along to a store. `buy` is what is still open, `home` what they may have. */
export default function SendList({ buy, home }: { buy: ShopItem[]; home: ShopItem[] }) {
  const { units, food, setFood } = useStore(), mine = storeNamed(food.store), here = mine?.find && mine.url ? { ...mine, url: mine.url } : undefined, all = mine?.url && !STORES.some((s) => s.id === mine.id) ? [{ ...mine, url: mine.url }, ...STORES] : STORES, text = listText(buy, home, units)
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
      {krogerOn() && buy.length > 0 && <><h3 className="mt-4 font-bold">Fill my Kroger cart</h3>
        <p className="mt-1 text-sm text-muted">We look up your list at your Kroger store. You check it, change it, and add it to your cart in one tap. You pay at Kroger.</p>
        <LinkButton to="/kroger" block variant="primary" className="mt-2">Fill my Kroger cart</LinkButton></>}
      <h3 className="mt-4 font-bold">Order from a store</h3>
      <p className="mt-1 text-sm text-muted">Pick your store. It copies your list and opens the store, and we remember it. You fill the cart and pay there, in your own account, because {krogerOn() ? 'these links can not do that for you' : 'stores do not let us do that for you'}.</p>
      <div className="mt-2 flex flex-wrap gap-2">{[...all].sort((a, b) => Number(b.id === food.store) - Number(a.id === food.store)).map((s) => <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" onClick={() => { void copy(); setFood((f) => (krogerOn() && f.store ? f : setHome(f, s.id))) }} className={cx('inline-flex min-h-11 items-center gap-1.5 rounded-2xl border bg-surface2 px-4 text-sm font-semibold', s.id === food.store ? 'border-accent text-accent' : 'border-line')}>{s.name}<Icon name="chevron" size={16} /></a>)}</div>
      {here && buy.length > 0 && <details className="mt-3 rounded-2xl bg-surface2 px-4 py-1"><summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold">Find each thing at {here.name}</summary>
        <p className="text-sm text-muted">Tap one to see it at {here.name}, and add it to your cart there.</p>
        <ul aria-label={`Find at ${here.name}`} className="divide-y divide-line">{buy.map((x) => <li key={x.id}><a href={findLink(here, x.name)} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-between gap-2 py-1 text-sm font-semibold"><span className="min-w-0 break-words">{x.name}</span><Icon name="chevron" size={16} className="shrink-0" /></a></li>)}</ul></details>}
      <p className="mt-3 text-xs text-muted">We send these stores nothing about you, and we earn nothing when you buy. When you tap one thing, the store sees that word.</p>
    </Card>
  )
}
