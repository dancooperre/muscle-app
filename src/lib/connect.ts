import { calendarLinkFor, testEvent } from './ics'

export type Target = 'calendar' | 'phone' | 'reminder'
export type Status = 'connected' | 'file' | 'skipped' | 'failed'
export type Method = 'google' | 'ics-file' | 'push' | 'none'

export interface ConnectionResult {
  target: Target
  name: string
  provider: string
  method: Method
  status: Status
  message: string
  at: number
}

export interface Env {
  hasBlob: boolean
  hasNotification: boolean
  hasPush: boolean
  hasServiceWorker: boolean
  standalone: boolean
  online: boolean
}
export interface Deps {
  env: Env
  googleClientId?: string
  googleConnect: (clientId: string) => Promise<void>
  now: () => number
}

export function detectEnv(): Env {
  return {
    hasBlob: typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function',
    hasNotification: typeof Notification !== 'undefined',
    hasPush: typeof window !== 'undefined' && 'PushManager' in window,
    hasServiceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
    standalone: typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true),
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
  }
}

export type CalendarProvider = 'google' | 'apple' | 'outlook' | 'yahoo' | 'proton' | 'other'
export function classifyCalendar(name: string): CalendarProvider {
  const n = name.toLowerCase()
  if (/google|gmail|gcal/.test(n)) return 'google'
  if (/apple|icloud|\bmac\b|ios cal/.test(n)) return 'apple'
  if (/outlook|hotmail|office ?365|microsoft|exchange|m365|live\.com/.test(n)) return 'outlook'
  if (/yahoo/.test(n)) return 'yahoo'
  if (/proton/.test(n)) return 'proton'
  return 'other'
}

export function classifyPhone(name: string): 'iphone' | 'android' | 'other' {
  const n = name.toLowerCase()
  if (/iphone|\bios\b|apple/.test(n)) return 'iphone'
  if (/android|samsung|galaxy|pixel|oneplus|xiaomi|redmi|huawei|motorola|moto |nokia|oppo|vivo|sony|realme/.test(n)) return 'android'
  return 'other'
}

const make = (target: Target, name: string, provider: string, method: Method, status: Status, message: string, deps: Deps): ConnectionResult =>
  ({ target, name, provider, method, status, message, at: deps.now() })

const FILE_NOTE = 'Workouts arrive as a calendar file (.ics) with alerts built in.'

function googleError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  if (/popup_closed|popup_failed/.test(m)) return 'The Google sign-in window was closed or blocked.'
  if (/access_denied/.test(m)) return 'Google access was not allowed.'
  if (/script_blocked/.test(m)) return "Google's sign-in could not load. Check your connection or ad blocker."
  if (/verify_/.test(m)) return `Google signed you in but the calendar check failed (${m.replace('verify_', 'error ')}).`
  return `Google did not connect (${m}).`
}

export async function connectCalendar(rawName: string, deps: Deps): Promise<ConnectionResult> {
  const name = rawName.trim()
  if (!name) return make('calendar', name, 'other', 'none', 'failed', 'Type the name of your calendar first.', deps)
  const provider = classifyCalendar(name)

  if (provider === 'google') {
    if (!deps.googleClientId)
      return make('calendar', name, provider, 'none', 'failed', "Google Calendar sign-in is not switched on for this app yet (it needs a Google client ID from the app owner). You can use a calendar file instead.", deps)
    if (!deps.env.online) return make('calendar', name, provider, 'none', 'failed', 'You are offline. Connect to the internet and try again.', deps)
    try {
      await deps.googleConnect(deps.googleClientId)
      return make('calendar', name, provider, 'google', 'connected', 'Connected. Your workouts go in their own Muscle App calendar in Google Calendar.', deps)
    } catch (e) {
      return make('calendar', name, provider, 'none', 'failed', googleError(e), deps)
    }
  }

  if (!deps.env.hasBlob)
    return make('calendar', name, provider, 'none', 'failed', "This browser can't create calendar files or links.", deps)
  const direct: Record<string, string> = {
    apple: "Apple Calendar can't be linked directly from a website.",
    outlook: "Outlook Calendar can't be linked directly without a sign-in setup that isn't on yet.",
    yahoo: "Yahoo Calendar can't be linked directly from this app.",
    proton: "Proton Calendar can't be linked directly from this app.",
    other: `We can't link to "${name}" directly, but nearly every calendar can import a calendar file.`,
  }
  return make('calendar', name, provider, 'ics-file', 'file', `${direct[provider]} ${FILE_NOTE}`, deps)
}

export async function connectPhone(rawName: string, deps: Deps): Promise<ConnectionResult> {
  const name = rawName.trim()
  if (!name) return make('phone', name, 'other', 'none', 'failed', 'Type the make or model of your phone first.', deps)
  const provider = classifyPhone(name)
  const { env } = deps
  if (env.hasNotification && env.hasPush && env.hasServiceWorker) {
    const needInstall = provider === 'iphone' && !env.standalone
    return make('phone', name, provider, 'push', 'connected',
      needInstall
        ? 'This browser supports phone notifications once the site is added to your Home Screen (Share, then Add to Home Screen).'
        : 'This browser supports phone notifications.', deps)
  }
  return make('phone', name, provider, 'none', 'failed',
    "This browser can't send phone notifications (no push support). Calendar alerts will work instead.", deps)
}

export async function connectReminderApp(rawName: string, deps: Deps): Promise<ConnectionResult> {
  const name = rawName.trim()
  if (!name) return make('reminder', name, 'other', 'none', 'failed', 'Type the name of your reminder app first.', deps)
  if (!deps.env.hasBlob) return make('reminder', name, 'other', 'none', 'failed', "This browser can't create calendar files or links.", deps)
  return make('reminder', name, 'other', 'ics-file', 'file',
    `We can't link to "${name}" directly. Reminders will be alerts inside a calendar file (.ics) that most calendars and reminder apps can import.`, deps)
}

export function connect(target: Target, name: string, deps: Deps): Promise<ConnectionResult> {
  return target === 'calendar' ? connectCalendar(name, deps) : target === 'phone' ? connectPhone(name, deps) : connectReminderApp(name, deps)
}

export function skipResult(target: Target, name: string, deps: Pick<Deps, 'now'>): ConnectionResult {
  return { target, name: name.trim(), provider: 'other', method: 'ics-file', status: 'skipped', message: 'Using a calendar file (.ics) with alerts instead.', at: deps.now() }
}

export const isOk = (r?: ConnectionResult) => !!r && r.status !== 'failed'
export const testLink = (r: ConnectionResult) => calendarLinkFor(r.provider, testEvent())
