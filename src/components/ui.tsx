import { useState, type ReactNode } from 'react'

export function Why({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="min-h-11 text-sm font-medium text-accent underline underline-offset-4"
      >
        Why this?
      </button>
      {open && <p className="mt-1 text-sm leading-relaxed text-muted">{children}</p>}
    </div>
  )
}

export const Card = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <section className={`rounded-2xl border border-line bg-card p-4 ${className}`}>{children}</section>
)

export const Page = ({ title, kicker, children }: { title: string; kicker?: string; children: ReactNode }) => (
  <main className="mx-auto w-full max-w-md px-4 pb-28 pt-6">
    {kicker && <p className="text-sm font-semibold uppercase tracking-widest text-accent">{kicker}</p>}
    <h1 className="mb-4 text-2xl font-bold">{title}</h1>
    <div className="space-y-4">{children}</div>
  </main>
)

export const btnPrimary =
  'inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-5 font-semibold text-black active:opacity-80 disabled:opacity-40'
export const btnGhost =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-4 text-sm font-medium active:bg-card'
