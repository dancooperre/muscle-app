/**
 * "Update app": throws away the app's own files and loads the newest ones.
 * It never touches what the person saved (localStorage and IndexedDB).
 */
export interface Version { /** short commit id */ id: string; /** when that version was made, in seconds */ at: number }
declare const __APP_VERSION__: Version
export const VERSION: Version = typeof __APP_VERSION__ === 'undefined' ? { id: 'dev', at: 0 } : __APP_VERSION__

/** "Dec 22, 2026 (f6951f3)" */
export const versionText = (v: Version): string =>
  v.at ? `${new Date(v.at * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} (${v.id})` : v.id
export const isNewer = (theirs: Version | undefined, mine: Version = VERSION): boolean => !!theirs && theirs.id !== mine.id && theirs.at >= mine.at

const isVersion = (v: unknown): v is Version => typeof v === 'object' && v !== null && typeof (v as Version).id === 'string' && Number.isFinite((v as Version).at)
/** The version on the website now, or undefined with no internet. */
export async function latestVersion(get: typeof fetch = fetch): Promise<Version | undefined> {
  try {
    const r = await get(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
    const v: unknown = r.ok ? await r.json() : undefined
    return isVersion(v) ? v : undefined
  } catch { return undefined }
}

const FLAG = 'muscle-updated-from'
export interface UpdateDeps {
  latest: () => Promise<Version | undefined>
  worker?: { getRegistration: () => Promise<{ scope: string; unregister: () => Promise<boolean> } | undefined> }
  caches?: Pick<CacheStorage, 'keys' | 'delete'>
  /** the web address of this app: other sites on the same domain keep their files */
  scope: string
  flag: Pick<Storage, 'setItem'>
  reload: () => void
}
const browser = (): UpdateDeps => ({
  latest: latestVersion,
  worker: 'serviceWorker' in navigator ? navigator.serviceWorker : undefined,
  caches: 'caches' in window ? window.caches : undefined,
  scope: new URL('./', window.location.href).href,
  flag: window.sessionStorage,
  reload: () => window.location.reload(),
})
/** False means the site could not be reached, and nothing was changed. */
export async function updateApp(d: UpdateDeps = browser()): Promise<boolean> {
  // without internet the old files are all there is, so keep them
  if (!(await d.latest())) return false
  try { d.flag.setItem(FLAG, VERSION.id) } catch { /* only the message afterwards is lost */ }
  try { await (await d.worker?.getRegistration())?.unregister() } catch { /* the reload still gets the new files */ }
  try { for (const k of (await d.caches?.keys()) ?? []) if (k.includes(d.scope)) await d.caches!.delete(k) } catch { /* same */ }
  d.reload()
  return true
}
/** After the reload: what to tell them, once. */
export function updateNote(flag: Pick<Storage, 'getItem' | 'removeItem'>, now: Version = VERSION): string | undefined {
  try {
    const from = flag.getItem(FLAG)
    if (!from) return undefined
    flag.removeItem(FLAG)
    return from === now.id ? `You have the newest version, ${versionText(now)}.` : `Updated to version ${versionText(now)}. Your data is all still here.`
  } catch { return undefined }
}
