import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, useLocation, type LinkProps } from 'react-router-dom'
import { GEAR_ON, STEP } from '../lib/simple'
import { TABS } from '../data/tabs'
import Logo from './Logo'
import Icon, { type IconName } from './Icon'

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

// ---------- buttons ----------
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'
const V: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink shadow-[var(--glow)]',
  secondary: 'border border-line bg-surface2 text-text',
  ghost: 'text-accent',
  danger: 'border border-danger/40 bg-danger/10 text-danger',
}
const Z: Record<Size, string> = { sm: 'min-h-11 px-4 text-sm', md: 'min-h-12 px-5 text-base', lg: 'min-h-14 px-6 text-lg' }
const base = 'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-40'
export const btn = (v: Variant = 'primary', s: Size = 'md', block = false) => cx(base, V[v], Z[s], block && 'w-full')

interface BProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: Size; block?: boolean; icon?: IconName }
/** Inside a form a button would save it, so only `type="submit"` does. */
export function Button({ variant = 'primary', size = 'md', block, icon, className, children, ...rest }: BProps) {
  return <button type="button" {...rest} className={cx(btn(variant, size, block), className)}>{icon && <Icon name={icon} size={18} />}{children}</button>
}
export function LinkButton({ variant = 'secondary', size = 'md', block, icon, className, children, ...rest }: LinkProps & { variant?: Variant; size?: Size; block?: boolean; icon?: IconName }) {
  return <Link {...rest} className={cx(btn(variant, size, block), className)}>{icon && <Icon name={icon} size={18} />}{children}</Link>
}
export function IconButton({ icon, label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return <button type="button" {...rest} aria-label={label} className={cx('flex size-11 items-center justify-center rounded-full border border-line bg-surface2 transition active:scale-95 disabled:opacity-30', className)}><Icon name={icon} size={20} /></button>
}

// ---------- layout ----------
/** One tap to the calendar, in the same corner of every tab. The calendar's own button leads back to that tab. */
const CalendarButton = ({ from }: { from: string }) => (
  <Link to="/calendar" state={{ from }} aria-label="My calendar" data-help="calbutton" className="flex min-h-12 min-w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-line bg-surface2 px-2 text-xs font-semibold transition active:scale-95">
    <Icon name="calendar" size={20} className="text-accent" />Calendar
  </Link>
)
/** The settings have no tab: they are behind this button, next to the calendar, at the top right of every tab. */
const Gear = () => (
  <Link to="/more" aria-label="Settings" data-help="more" className="flex min-h-12 min-w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-line bg-surface2 px-2 text-xs font-semibold transition active:scale-95">
    <Icon name="gear" size={20} className="text-accent" />Settings
  </Link>
)
/** Every screen uses this: same width, spacing and header, so new screens line up automatically. */
export function Screen({ kicker, title, subtitle, action, children }: { kicker?: string; title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  const { pathname } = useLocation(), tab = TABS.some((t) => t.to === pathname)
  return (
    <main className="rise mx-auto w-full max-w-md px-4 pb-[calc(var(--tab-h)+2.5rem+var(--pile,0px)+env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] md:max-w-3xl md:px-6">
      <header className="mb-5 flex items-start gap-2">
        {/* the calendar keeps its corner: a wide action goes under the title, never the calendar */}
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-3">
          <div className={cx('flex-1', tab ? 'min-w-[min(100%,7.5rem)]' : 'min-w-[min(100%,9rem)]')}>
            <div className="mb-1 flex items-center gap-2">
              <Logo />
              {kicker && <p className="text-xs font-semibold uppercase tracking-widest text-accent">{kicker}</p>}
            </div>
            <h1 className="text-balance break-words text-[1.75rem] font-extrabold leading-tight tracking-tight">{title}</h1>
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
        {tab && <CalendarButton from={pathname} />}
        {STEP.tabs && GEAR_ON.includes(pathname) && <Gear />}
      </header>
      <div className="space-y-4">{children}</div>
    </main>
  )
}
/** Back-compat name used by older screens. */
export const Page = Screen

export function Card({ children, className, tone = 'default', help }: { children: ReactNode; className?: string; tone?: 'default' | 'hero' | 'flat'; /** the name the walkthrough finds it by, see data/help.ts */ help?: string }) {
  return (
    <section data-help={help} className={cx('card rounded-3xl p-4',
      tone === 'default' && 'border border-line bg-surface',
      tone === 'hero' && 'border border-accent/40 bg-gradient-to-br from-[var(--color-hero,color-mix(in_srgb,var(--color-accent)_15%,transparent))] via-surface to-surface',
      tone === 'flat' && 'bg-surface2', className)}>
      {children}
    </section>
  )
}
export const SectionTitle = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <div className="mb-2 flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-widest text-muted">{children}</h2>{action}</div>
)

/** A big number with a label: calories, protein, sets... */
export function Stat({ label, value, unit, caption, badge, onInfo, infoOpen }: { label: string; value: ReactNode; unit?: string; caption?: string; badge?: string; onInfo?: () => void; infoOpen?: boolean }) {
  return (
    <div className="min-w-0 flex-1 rounded-3xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <p className="min-w-0 text-xs font-semibold uppercase tracking-widest text-muted">{label}</p>
        {onInfo && <button onClick={onInfo} aria-expanded={infoOpen} aria-label={`Why this? ${label}`} className="-m-3 flex size-11 shrink-0 items-center justify-center text-accent"><Icon name="info" size={18} /></button>}
      </div>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1 text-4xl font-extrabold leading-none tracking-tight tabular-nums"><span>{value}</span><span className="text-base font-semibold text-muted">{unit}</span></p>
      {(caption || badge) && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          {badge && <Badge tone="accent">{badge}</Badge>}{caption}
        </p>
      )}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'danger' }) {
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold',
    tone === 'neutral' && 'bg-surface2 text-muted', tone === 'accent' && 'bg-accent/15 text-accent', tone === 'danger' && 'bg-danger/15 text-danger')}>{children}</span>
}

/** "Why this?" note. Every number the app picks has one. */
export function Why({ children, label = 'Why this?' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-medium text-accent">
        <Icon name="info" size={16} />{label}<Icon name={open ? 'up' : 'down'} size={14} />
      </button>
      {open && <p className="rise mb-1 rounded-2xl bg-surface2 p-3 text-sm leading-relaxed text-muted">{children}</p>}
    </div>
  )
}
/** The panel only, for when one button opens a note under several tiles. */
export const WhyPanel = ({ children }: { children: ReactNode }) => <p className="rise rounded-2xl bg-surface2 p-3 text-sm leading-relaxed text-muted">{children}</p>

// ---------- choices ----------
export function Chip({ on, children, onClick, className, ...rest }: { on: boolean; children: ReactNode; onClick: () => void; className?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>) {
  return (
    <button type="button" {...rest} onClick={onClick} aria-pressed={on}
      className={cx('min-h-11 rounded-2xl border px-4 text-sm font-semibold transition active:scale-[.97]',
        on ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-surface2 text-text', className)}>
      {children}
    </button>
  )
}
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T | undefined; options: { v: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-2xl bg-surface2 p-1">
      {options.map((o) => (
        <button type="button" key={o.v} aria-pressed={value === o.v} onClick={() => onChange(o.v)}
          className={cx('min-h-11 min-w-0 flex-1 rounded-xl px-2 [overflow-wrap:anywhere] text-sm font-semibold transition', value === o.v ? 'bg-accent text-accent-ink' : 'text-muted')}>{o.label}</button>
      ))}
    </div>
  )
}
export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-2 overflow-hidden rounded-full bg-surface2">
      <div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
    </div>
  )
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="block"><span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>{children}{hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}</label>
}
export const inputCls = 'min-h-12 w-full rounded-2xl border border-line bg-surface2 px-4 text-base outline-none focus:border-accent'

/** A row in a grouped list (Settings, answers). */
export function Row({ title, value, onClick, icon, children }: { title: string; value?: ReactNode; onClick?: () => void; icon?: IconName; children?: ReactNode }) {
  const inner = (
    <>
      {icon && <span className="flex size-9 items-center justify-center rounded-xl bg-surface2 text-accent"><Icon name={icon} size={18} /></span>}
      <span className="min-w-0 flex-1 text-left"><span className="block text-sm text-muted">{title}</span>{value !== undefined && <span className="block break-words font-semibold">{value}</span>}{children}</span>
      {onClick && <Icon name="chevron" size={18} className="text-muted" />}
    </>
  )
  const cls = 'flex min-h-14 w-full items-center gap-3 py-2'
  return onClick ? <button onClick={onClick} className={cls}>{inner}</button> : <div className={cls}>{inner}</div>
}

/** Action bar pinned to the bottom of the screen. Sticky (not fixed), so it never covers the options
 *  and scrolling works the same in every mobile browser, including with the keyboard open. */
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <>
      <div aria-hidden className="h-6 shrink-0" />
      <div className="sticky bottom-0 z-30 -mx-4 mt-auto border-t border-line bg-bg px-4 pt-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        <div className="mx-auto max-w-md space-y-2 md:max-w-xl">{children}</div>
      </div>
    </>
  )
}
