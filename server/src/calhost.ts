/** Calendar links we read, and nothing else: so nobody can use the server to open other addresses. The app uses this list too. */
export type LinkKind = 'google' | 'apple' | 'outlook'
export function linkKind(raw: string): LinkKind | undefined {
  let u: URL
  try { u = new URL(raw) } catch { return undefined }
  if (raw.length > 1000 || u.protocol !== 'https:' || u.port || u.username || u.password) return undefined
  if (u.hostname === 'calendar.google.com' && /^\/calendar\/ical\/.+\.ics$/.test(u.pathname)) return 'google'
  if (/(^|\.)icloud\.com$/.test(u.hostname) && u.pathname.startsWith('/published/')) return 'apple'
  if (/^outlook\.(live|office|office365)\.com$/.test(u.hostname) && /^\/owa\/calendar\/.+\.ics$/.test(u.pathname)) return 'outlook'
  return undefined
}
