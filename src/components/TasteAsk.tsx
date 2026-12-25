import { useState } from 'react'
import type { Profile } from '../lib/types'
import { useStore } from '../store'
import TastePicker from './TastePicker'
import { Sheet } from './food'
import { BottomBar, Button, Card } from './ui'

/** "Do you like most foods, or only some?" once, for people who did the quiz before this question existed. */
export default function TasteAsk({ p }: { p: Profile }) {
  const set = useStore((s) => s.setAnswer)
  const [open, setOpen] = useState(false), [list, setList] = useState(p.foodsLiked ?? [])
  if (p.tastes !== undefined && !open) return null
  return (
    <Card>
      <h2 className="font-bold">Do you like most foods, or only some?</h2>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2"><Button size="sm" variant="secondary" onClick={() => set('tastes', 'most')}>Most foods</Button><Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Only some</Button></div>
      {open && (
        <Sheet title="Which foods do you like?" onClose={() => setOpen(false)}>
          <TastePicker value={list} onChange={setList} />
          <BottomBar><Button size="lg" block disabled={!list.length} onClick={() => { set('foodsLiked', list); set('tastes', 'some'); setOpen(false) }}>Save</Button></BottomBar>
        </Sheet>
      )}
    </Card>
  )
}
