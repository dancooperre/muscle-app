import { saveBackupFile } from '../lib/savebackup'
import { useRoom } from '../lib/slim'
import { Button } from './ui'

/** The phone has no room left for this app. Says it out loud, because from now on nothing new is kept. */
export default function RoomCard() {
  if (!useRoom((s) => s.full)) return null
  return (
    <div role="alert" className="mx-4 mt-4 rounded-2xl border border-danger bg-surface p-4">
      <p className="font-bold">Your phone has no room left for this app</p>
      <p className="mt-1 text-sm">New things are not saved right now. Save a backup file first, so nothing gets lost, and keep the app open until you did.</p>
      <Button size="sm" className="mt-3" onClick={() => saveBackupFile()}>Save a backup file</Button>
    </div>
  )
}
