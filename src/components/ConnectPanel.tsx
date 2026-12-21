import { useState } from 'react'
import { useStore } from '../store'
import { connect, detectEnv, isOk, skipResult, testLink, type Target } from '../lib/connect'
import { connectGoogle, googleClientId } from '../lib/google'
import { buildIcs, downloadIcs, testEvent } from '../lib/ics'
import type { Profile } from '../lib/types'
import { btnGhost, btnPrimary } from './ui'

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
        id="connect-name" autoFocus value={name} placeholder={placeholder}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && name.trim() && !busy && !ok && run()}
        className="min-h-14 w-full rounded-xl border border-line bg-card px-4"
      />

      {!ok && (
        <button disabled={busy || !name.trim()} onClick={run} className={`${btnPrimary} mt-4`}>
          {busy ? 'Connecting…' : result ? 'Try again' : 'Connect'}
        </button>
      )}

      {result && (
        <div role="status" aria-live="polite" className={`mt-4 rounded-xl border p-4 ${ok ? 'border-accent/60 bg-accent/10' : 'border-red-500/60 bg-red-500/10'}`}>
          <p className={`font-bold ${ok ? 'text-accent' : 'text-red-400'}`}>
            {result.status === 'failed' ? 'Failed' : result.status === 'skipped' ? 'Skipped' : 'Success'}
          </p>
          <p className="mt-1 text-sm">{result.message}</p>
        </div>
      )}

      {result?.status === 'failed' && (
        <button onClick={skip} className={`${btnGhost} mt-3 w-full`}>{skipText[target]}</button>
      )}

      {canFile && (
        <div className="mt-3 flex flex-col gap-2">
          <button className={btnGhost} onClick={() => downloadIcs('muscle-app-test.ics', buildIcs([testEvent()]))}>Download a test calendar file</button>
          {link && <a className={btnGhost} href={link} target="_blank" rel="noreferrer">Open "Add to calendar" link</a>}
        </div>
      )}

      {ok && (
        <>
          {onContinue && <button onClick={onContinue} className={`${btnPrimary} mt-6`}>{nextLabel}</button>}
          <button onClick={() => setConnection(target, undefined)} className={`${btnGhost} mt-2 w-full`}>Use a different name</button>
        </>
      )}
    </div>
  )
}
