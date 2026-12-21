import { useState } from 'react'
import { useStore } from '../store'
import { connect, detectEnv, isOk, skipResult, testLink, type Target } from '../lib/connect'
import { connectGoogle, googleClientId } from '../lib/google'
import { buildIcs, downloadIcs, testEvent } from '../lib/ics'
import type { Profile } from '../lib/types'
import { Button, btn, inputCls } from './ui'

interface Props {
  target: Target
  nameKey: 'calendarOther' | 'phoneOther' | 'remindOther'
  label: string
  placeholder: string
  nextLabel?: string
  onContinue?: () => void
}

const skipText: Record<Target, string> = {
  calendar: 'Skip, use calendar file instead',
  phone: 'Skip, use calendar file instead',
  reminder: 'Skip, use calendar file instead',
}

export default function ConnectPanel({ target, nameKey, label, placeholder, nextLabel, onContinue }: Props) {
  const saved = useStore((s) => s.profile[nameKey]) ?? ''
  const result = useStore((s) => s.connections[target])
  const setAnswer = useStore((s) => s.setAnswer)
  const setConnection = useStore((s) => s.setConnection)
  const [name, setName] = useState(saved)
  const [busy, setBusy] = useState(false)
  const deps = () => ({ env: detectEnv(), googleClientId: googleClientId(), googleConnect: connectGoogle, now: Date.now })

  async function run() {
    setBusy(true)
    setAnswer(nameKey as keyof Profile, name.trim() as never)
    setConnection(target, undefined)
    try {
      setConnection(target, await connect(target, name, deps()))
    } finally {
      setBusy(false)
    }
  }
  function skip() {
    setAnswer(nameKey as keyof Profile, name.trim() as never)
    setConnection(target, skipResult(target, name, deps()))
  }

  const ok = isOk(result)
  const link = result && ok ? testLink(result) : undefined
  const canFile = result && ok && result.method !== 'push' && detectEnv().hasBlob

  return (
    <div>
      <label htmlFor="connect-name" className="mb-2 block text-sm text-muted">{label}</label>
      <input
        id="connect-name" autoFocus={!!onContinue} value={name} placeholder={placeholder}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && name.trim() && !busy && !ok && run()}
        className={inputCls}
      />

      {!ok && (
        <Button block className="mt-4" disabled={busy || !name.trim()} onClick={run}>
          {busy ? 'Connecting…' : result ? 'Try again' : 'Connect'}
        </Button>
      )}

      {result && (
        <div role="status" aria-live="polite" className={`mt-4 rounded-2xl border p-4 ${ok ? 'border-accent/60 bg-accent/10' : 'border-danger/60 bg-danger/10'}`}>
          <p className={`font-bold ${ok ? 'text-accent' : 'text-danger'}`}>
            {result.status === 'failed' ? 'Failed' : result.status === 'skipped' ? 'Skipped' : 'Success'}
          </p>
          <p className="mt-1 text-sm">{result.message}</p>
        </div>
      )}

      {result?.status === 'failed' && (
        <Button variant="secondary" block className="mt-3" onClick={skip}>{skipText[target]}</Button>
      )}

      {canFile && (
        <div className="mt-3 flex flex-col gap-2">
          <Button variant="secondary" icon="download" onClick={() => downloadIcs('muscle-app-test.ics', buildIcs([testEvent()]))}>Download a test calendar file</Button>
          {link && <a className={btn('secondary')} href={link} target="_blank" rel="noreferrer">Open "Add to calendar" link</a>}
        </div>
      )}

      {ok && (
        <>
          {onContinue && <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg/90 px-4 pt-3 backdrop-blur-xl" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}><div className="mx-auto max-w-md md:max-w-xl"><Button size="lg" block onClick={onContinue}>{nextLabel}</Button></div></div>}
          <Button variant="ghost" block className="mt-2" onClick={() => setConnection(target, undefined)}>Use a different name</Button>
        </>
      )}
    </div>
  )
}
