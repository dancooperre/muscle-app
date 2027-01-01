import { useState } from 'react'
import { findStore, type Found } from '../lib/findstore'
import Icon from './Icon'
import { Field, inputCls } from './ui'

/** Type any store. It says right away what that store lets us do. */
export default function StoreFinder({ onPick }: { onPick: (f: Found) => void }) {
  const [text, setText] = useState(''), list = findStore(text)
  const what = (f: Found) => (f.kind === 'kroger' ? 'Part of the Kroger family: real prices and aisles' : f.kind === 'store' ? 'Opens its own site. You type its prices' : 'Use this name. We help you find it on the map')
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (list[0]) onPick(list[0]) }}>
      <Field label="Name of your store"><input autoFocus autoComplete="off" maxLength={40} className={inputCls} placeholder="For example Meijer" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      {list.length > 0 && <ul aria-label="Stores that fit" className="mt-2 divide-y divide-line">{list.map((f) => <li key={f.kind + f.name}><button type="button" className="flex min-h-14 w-full items-center justify-between gap-2 py-2 text-left" onClick={() => onPick(f)}><span className="min-w-0"><span className="block break-words font-semibold">{f.name}</span><span className="block text-sm text-muted">{what(f)}</span></span><Icon name="chevron" size={18} className="shrink-0" /></button></li>)}</ul>}
    </form>
  )
}
