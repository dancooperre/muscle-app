import { useStore } from '../store'
import { makeBackup } from './backup'
import { ymd } from './week'

/** One tap: everything on this phone as one file. */
export function saveBackupFile(): void {
  useStore.getState().setBackupAt(ymd(new Date()))
  const b = makeBackup(localStorage.getItem('muscle-app'), localStorage.getItem('muscle-theme'))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' }))
  a.download = `muscle-app-backup-${b.savedAt.slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
