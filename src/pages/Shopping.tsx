import { useState } from 'react'
import { AllergyNote } from '../components/Allergy'
import Icon from '../components/Icon'
import { Button, Card, LinkButton, Screen, cx, inputCls } from '../components/ui'
import { addShopping, shopText, type ShopItem } from '../lib/food'
import { AT_HOME } from '../lib/menu'
import { useStore } from '../store'

export default function Shopping() {
  const { food, setFood, units } = useStore()
  const [text, setText] = useState('')
  // to buy first, then what most kitchens have, then what is in the basket
  const rank = (x: ShopItem) => (x.done ? 2 : x.plan && AT_HOME.test(x.name) ? 1 : 0)
  const list = food.shopping.filter((x) => !x.gone).sort((a, b) => rank(a) - rank(b))
  return (
    <Screen title="Shopping list" action={<LinkButton to="/eat" size="sm" icon="back">Eat</LinkButton>}>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setFood((f) => addShopping(f, [{ name: text }])); setText('') }}>
        <input aria-label="Add to the list" placeholder="Add anything" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} className={inputCls} /><Button type="submit" disabled={!text.trim()}>Add</Button>
      </form>
      <Card className="py-2!">
        {list.length === 0 ? <p className="py-3 text-sm text-muted">Nothing yet. Make a meal plan and the list fills itself, or type something above.</p> : (
          <ul className="divide-y divide-line">
            {list.map((x, k) => (
              <li key={x.id}>
                {rank(x) === 1 && (k === 0 || rank(list[k - 1]) < 1) && <p className="pt-4 text-xs font-semibold uppercase tracking-widest text-muted">You may have these at home</p>}
                <div className="flex items-center gap-1">
                <button role="checkbox" aria-checked={!!x.done} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setFood((f) => ({ ...f, shopping: f.shopping.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) }))}>
                  <span className={cx('flex size-7 shrink-0 items-center justify-center rounded-lg border-2', x.done ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface2')}>{x.done && <Icon name="check" size={16} />}</span>
                  <span className={cx('min-w-0 break-words font-semibold', x.done && 'text-muted line-through')}>{x.name}{shopText(x, units) && <span className="block text-sm font-normal text-muted">{shopText(x, units)}</span>}{!x.done && <AllergyNote text={x.name} />}</span>
                </button>
                <button aria-label={`Remove ${x.name}`} className="flex size-11 items-center justify-center text-muted" onClick={() => setFood((f) => ({ ...f, shopping: x.plan ? f.shopping.map((y) => (y.id === x.id ? { ...y, gone: true as const } : y)) : f.shopping.filter((y) => y.id !== x.id) }))}><Icon name="x" size={18} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <LinkButton to="/ahead" block>Meal plan</LinkButton>
      {list.some((x) => x.done) && <Button variant="secondary" block onClick={() => setFood((f) => ({ ...f, shopping: f.shopping.flatMap((x) => (!x.done ? [x] : x.plan ? [{ ...x, gone: true as const }] : [])) }))}>Clear what I bought</Button>}
    </Screen>
  )
}
