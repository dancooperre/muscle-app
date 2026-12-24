import { useEffect, useState } from 'react'
import Icon from '../components/Icon'
import { Button, Card, IconButton, LinkButton, Screen, SectionTitle, Segmented, cx } from '../components/ui'
import { ACCENTS, FONTS, PLAN_PARTS, SIZES, canHide, isDefaultLook, loadFont, movePart, planOrder, type AccentId, type FontId, type Look, type PartId, type SizeId } from '../lib/look'
import { loadChoice, resolveTheme, saveChoice, type ThemeChoice } from '../lib/theme'
import { useStore } from '../store'

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]

/** Make it yours. Every choice shows on the whole app right away. */
export default function LookPage() {
  const { look, setLook } = useStore()
  const [choice, setChoice] = useState<ThemeChoice>(loadChoice)
  const [undo, setUndo] = useState<Look>()
  const theme = resolveTheme(choice, matchMedia('(prefers-color-scheme: dark)').matches), order = planOrder(look), hidden = look.hidden ?? []
  const accent = look.accent ?? 'lime', font = look.font ?? 'inter'
  // so every name in the list is shown in its own letters
  useEffect(() => { keys(FONTS).forEach((f) => void loadFont(f)) }, [])
  const change = (l: Look) => { setUndo(undefined); setLook(l) }
  const toggle = (id: PartId) => change({ hidden: hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id] })
  return (
    <Screen title="Make it yours" kicker="Appearance" subtitle="You see every change right away." action={<LinkButton to="/plan" size="sm" icon="back">Plan</LinkButton>}>
      <div data-help="look-page" className="space-y-4">
        <Card>
          <h2 className="mb-2 font-bold">Light or dark</h2>
          <Segmented label="Light or dark" value={choice} onChange={(v) => { setChoice(v); saveChoice(v) }} options={[{ v: 'auto', label: 'Auto' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }]} />
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Your color</h2>
          <div role="group" aria-label="Your color" className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-2">
            {keys(ACCENTS).map((id: AccentId) => (
              <button key={id} aria-pressed={accent === id} onClick={() => change({ accent: id })} className={cx('flex min-h-11 flex-col items-center gap-1 rounded-2xl border p-2 text-xs font-semibold transition active:scale-[.97]', accent === id ? 'border-accent bg-accent/15' : 'border-line')}>
                <span className="flex size-9 items-center justify-center rounded-full" style={{ background: ACCENTS[id].color[theme], color: ACCENTS[id].ink[theme] }}>{accent === id && <Icon name="check" size={18} strokeWidth={3} />}</span>{ACCENTS[id].label}
              </button>
            ))}
          </div>
        </Card>
        <LinkButton to="/holidays" variant="secondary" block>Holiday looks and off days</LinkButton>
        <Card>
          <h2 className="mb-2 font-bold">Letters</h2>
          <div role="group" aria-label="Letters" className="space-y-2">
            {keys(FONTS).map((id: FontId) => (
              <button key={id} aria-pressed={font === id} onClick={() => change({ font: id })} style={{ fontFamily: FONTS[id].stack }} className={cx('flex min-h-11 w-full items-center gap-3 rounded-2xl border px-4 py-2 text-left transition', font === id ? 'border-accent bg-accent/15' : 'border-line')}>
                <span className="min-w-0 flex-1"><span className="block font-bold">{FONTS[id].label}</span><span className="block text-sm text-muted">{FONTS[id].note}</span></span>{font === id && <Icon name="check" size={20} strokeWidth={3} className="text-accent" />}
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-2 font-bold">Size of everything</h2>
          <Segmented label="Size of everything" value={look.size ?? 'normal'} onChange={(size: SizeId) => change({ size })} options={keys(SIZES).map((v) => ({ v, label: SIZES[v].label }))} />
          <p className="mt-2 text-sm text-muted">This comes on top of the text size of your phone.</p>
        </Card>
        <div>
          <SectionTitle>Your Plan tab</SectionTitle>
          <Card className="py-2!">
            <ol className="divide-y divide-line">
              {order.map((id, i) => {
                const off = hidden.includes(id), { label, note } = PLAN_PARTS[id]
                return (
                  <li key={id} className="flex flex-wrap items-center justify-end gap-x-1 gap-y-1 py-2">
                    <div className={cx('min-w-[9rem] flex-1', off && 'opacity-60')}><p className="font-semibold">{label}{off && <span className="ml-2 text-sm font-normal text-muted">hidden</span>}</p><p className="text-sm text-muted">{note}</p></div>
                    <span className="flex items-center gap-1">
                      {canHide(id) && <Button size="sm" variant="ghost" className="px-3!" aria-label={`${off ? 'Show' : 'Hide'} ${label}`} onClick={() => toggle(id)}>{off ? 'Show' : 'Hide'}</Button>}
                      <IconButton icon="up" label={`Move ${label} up`} disabled={i === 0} onClick={() => change({ order: movePart(look, id, -1) })} />
                      <IconButton icon="down" label={`Move ${label} down`} disabled={i === order.length - 1} onClick={() => change({ order: movePart(look, id, 1) })} />
                    </span>
                  </li>
                )
              })}
            </ol>
          </Card>
          <p className="mt-2 text-sm text-muted">Today's workout and your week can move, but always stay on the page.</p>
        </div>
        {!isDefaultLook(look) && <Button block variant="secondary" icon="undo" onClick={() => { setUndo(look); setLook(null) }}>Back to the default</Button>}
        {undo && <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface2 p-3"><span className="font-semibold">Everything is back to the default.</span><Button size="sm" onClick={() => { setLook(undo); setUndo(undefined) }}>Undo</Button></div>}
      </div>
    </Screen>
  )
}
