import { useStore } from '../store'
import { makeBackup } from './backup'
import { useRoom } from './slim'
import { ymd } from './week'

/** One tap: everything on this phone as one file. */
export function saveBackupFile(): void {
  useStore.getState().setBackupAt(ymd(new Date()))
  const o = useStore.persist?.getOptions(), now = useRoom.getState().full ? JSON.stringify({ state: useStore.getState(), version: o?.version ?? 0 }) : localStorage.getItem('muscle-app')
  const b = makeBackup(now, localStorage.getItem('muscle-theme'))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' }))
  a.download = `muscle-app-backup-${b.savedAt.slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
