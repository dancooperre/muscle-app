import { useState } from 'react'
import { Button, Card, Field, LinkButton, Screen, inputCls } from '../components/ui'

/** The place for coupon codes (Dan, December 23, 2026). There are none yet, so nothing is checked, saved or sent. */
export default function Code() {
  const [code, setCode] = useState(''), [tried, setTried] = useState(false)
  return (
    <Screen title="Enter a coupon code" action={<LinkButton to="/more?part=help" size="sm" icon="back">Settings</LinkButton>}>
      <Card>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (code.trim()) setTried(true) }}>
          <Field label="Coupon code"><input className={inputCls} value={code} maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => { setCode(e.target.value); setTried(false) }} /></Field>
          <Button type="submit" block disabled={!code.trim()}>Use this code</Button>
        </form>
        {tried && <div role="status" className="mt-4"><p className="font-semibold">Coupon codes are coming soon</p><p className="mt-1 text-sm">There are no coupons yet, so this one does nothing. Everything in the app is free right now.</p></div>}
      </Card>
    </Screen>
  )
}
