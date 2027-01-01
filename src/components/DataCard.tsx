import { SETTINGS_NAME, STEP } from '../lib/simple'
import { useRef, useState } from 'react'
import { Button, Card, Why } from './ui'
import { parseBackup } from '../lib/backup'
import { saveBackupFile } from '../lib/savebackup'
import { installInfo } from '../lib/pwa'
import { useStore } from '../store'

const KEY = 'muscle-app'
const STORE_VERSION = 7

/** Export and import everything. An installed iPhone app does not share data with Safari, so this moves it across. */
export default function DataCard({ importOnly }: { importOnly?: boolean }) {
  const installed = installInfo().standalone
  const [msg, setMsg] = useState<string | undefined>()
  const [pending, setPending] = useState<{ json: string; theme?: string; text: string } | undefined>()
  const file = useRef<HTMLInputElement>(null)
  const persist = useStore.persist

  const exportAll = () => {
    saveBackupFile()
    setMsg('Backup saved. Keep the file somewhere safe.')
  }
  const choose = async (f?: File) => {
    if (!f) return
    if (f.size > 20_000_000) return setMsg('That file is too big to be a backup.')
    const r = parseBackup(await f.text(), STORE_VERSION)
    if (!r.ok) return setMsg(r.error)
    setPending({ json: r.storeJson, theme: r.theme, text: `${r.summary.hasProfile ? 'Your answers' : 'No answers'} and ${r.summary.sessions} ${r.summary.sessions === 1 ? 'workout' : 'workouts'}` })
    setMsg(undefined)
  }
  const apply = async () => {
    if (!pending) return
    try { localStorage.setItem(KEY, pending.json) } catch { return setMsg('This backup does not fit on this phone. Your phone keeps what it had.') }
    if (pending.theme) localStorage.setItem('muscle-theme', pending.theme)
    await persist.rehydrate()
    useStore.getState().slim()
    setPending(undefined)
    setMsg('Backup restored.')
  }
  return (
    <Card>
      {importOnly
        ? <p className="text-sm text-muted">On your old phone, open the app, go to {SETTINGS_NAME}, then {STEP.tabs ? 'My data' : 'Your data'}, and tap Export. Send the file to this phone and choose it here.</p>
        : <>
          <p className="text-sm text-muted">{installed ? "Everything stays on this phone. Export a backup now and then, so you don't lose it if you change phones or clear your data." : 'Everything stays on this phone. Export a backup now and then, and before you install the app on your home screen.'}</p>
          <p className="mt-2 text-sm text-muted">Moving to a new phone? Export here, then import the file on the new phone.</p>
        </>}
      <div className={importOnly ? 'mt-3' : 'mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7.5rem),1fr))] gap-2'}>
        {!importOnly && <Button variant="secondary" icon="download" onClick={exportAll}>Export</Button>}
        <Button variant="secondary" block={importOnly} onClick={() => file.current?.click()}>{importOnly ? 'Choose backup file' : 'Import'}</Button>
      </div>
      <input ref={file} type="file" accept="application/json,.json" className="sr-only" aria-label="Choose a backup file" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = '' }} />
      {pending && (
        <div className="mt-3 rounded-2xl border border-accent/60 bg-accent/10 p-3">
          <p className="text-sm font-semibold">Replace what is on this phone with this backup?</p>
          <p className="mt-1 text-sm text-muted">{pending.text}. This overwrites your current data.</p>
          <div className="mt-2 flex gap-2"><Button block onClick={() => void apply()}>Restore</Button><Button block variant="secondary" onClick={() => setPending(undefined)}>Cancel</Button></div>
        </div>
      )}
      {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
      {!installed && <Why>The installed iPhone app keeps its own separate storage from Safari. Export in Safari, then import in the installed app, so nothing you entered is lost.</Why>}
    </Card>
  )
}
