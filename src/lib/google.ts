// Real Google Calendar connection (Google Identity Services, token kept in memory only).
// Needs VITE_GOOGLE_CLIENT_ID at build time.
const SCOPES = 'https://www.googleapis.com/auth/calendar.freebusy https://www.googleapis.com/auth/calendar.events.owned'
let token: string | null = null

export const getGoogleToken = () => token
export const googleClientId = (): string | undefined => import.meta.env.VITE_GOOGLE_CLIENT_ID || undefined

function loadGis(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as any).google?.accounts?.oauth2) return resolve()
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('script_blocked'))
    document.head.appendChild(s)
  })
}

export async function connectGoogle(clientId: string): Promise<void> {
  await loadGis()
  await new Promise<void>((resolve, reject) => {
    const client = (window as any).google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: (r: { access_token?: string; error?: string }) => {
        if (r.error || !r.access_token) return reject(new Error(r.error || 'no_token'))
        token = r.access_token
        resolve()
      },
      error_callback: (e: { type?: string }) => reject(new Error(e.type || 'popup_failed')),
    })
    client.requestAccessToken()
  })
  // Prove the token works by asking for busy times (free/busy scope).
  const now = new Date()
  const res = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ timeMin: now.toISOString(), timeMax: new Date(now.getTime() + 864e5).toISOString(), items: [{ id: 'primary' }] }),
  })
  if (!res.ok) { token = null; throw new Error(`verify_${res.status}`) }
}
