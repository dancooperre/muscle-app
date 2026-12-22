import { sanitizeState } from './sanitize'

export const BACKUP_VERSION = 1
export interface Backup { app: 'muscle-app'; backupVersion: number; savedAt: string; storeVersion: number; state: Record<string, unknown>; theme?: string }

/** Everything the app keeps on the phone, as one file you can move to another browser. */
export function makeBackup(raw: string | null, theme: string | null, now = new Date()): Backup {
  let parsed: { state?: unknown; version?: unknown } = {}
  try { parsed = raw ? JSON.parse(raw) : {} } catch { parsed = {} }
  return {
    app: 'muscle-app', backupVersion: BACKUP_VERSION, savedAt: now.toISOString(),
    storeVersion: typeof parsed.version === 'number' ? parsed.version : 0,
    state: (parsed.state && typeof parsed.state === 'object' ? parsed.state : {}) as Record<string, unknown>,
    ...(theme ? { theme } : {}),
  }
}

/** Remind them when there is something to lose: 2 weeks of use, and no backup file for 30 days. */
export function backupDue(i: { backupAt?: string; programStart?: string; entries: number; today: string }): boolean {
  if (i.entries < 5 || !i.programStart) return false
  const days = (a: string) => Math.round((Date.parse(`${i.today}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
  return i.backupAt ? days(i.backupAt) >= 30 : days(i.programStart) >= 14
}

export type ParsedBackup = { ok: true; storeJson: string; theme?: string; summary: { sessions: number; hasProfile: boolean } } | { ok: false; error: string }

/** Read a backup file. The data is cleaned the same way as on every app start, so a damaged file cannot break the app. */
export function parseBackup(text: string, currentVersion: number): ParsedBackup {
  let b: unknown
  try { b = JSON.parse(text) } catch { return { ok: false, error: 'That file is not a backup from this app (it is not valid JSON).' } }
  if (typeof b !== 'object' || b === null || (b as Backup).app !== 'muscle-app' || typeof (b as Backup).state !== 'object' || (b as Backup).state === null)
    return { ok: false, error: 'That file is not a backup from this app.' }
  const bk = b as Backup
  if (typeof bk.storeVersion === 'number' && bk.storeVersion > currentVersion) return { ok: false, error: 'This backup is from a newer version of the app. Update the app and try again.' }
  const state = sanitizeState(bk.state)
  const sessions = Object.keys((state.sessions as object) ?? {}).length
  const hasProfile = Object.keys((state.profile as object) ?? {}).length > 0
  return { ok: true, storeJson: JSON.stringify({ state, version: typeof bk.storeVersion === 'number' ? bk.storeVersion : currentVersion }), theme: typeof bk.theme === 'string' ? bk.theme : undefined, summary: { sessions, hasProfile } }
}
