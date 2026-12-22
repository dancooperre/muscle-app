export type ThemeChoice = 'auto' | 'light' | 'dark'
export type Theme = 'light' | 'dark'
export const THEME_KEY = 'muscle-theme'
/** Browser bar colours, kept in step with --color-bg in index.css. */
export const THEME_COLOR: Record<Theme, string> = { dark: '#08080a', light: '#f6f6f3' }

export const isChoice = (v: unknown): v is ThemeChoice => v === 'auto' || v === 'light' || v === 'dark'

/** What the user picked; anything unknown (or no saved value) means Auto. */
export const readChoice = (raw: string | null | undefined): ThemeChoice => (isChoice(raw) ? raw : 'auto')

/** Auto follows the phone's setting. */
export const resolveTheme = (choice: ThemeChoice, systemDark: boolean): Theme => (choice === 'auto' ? (systemDark ? 'dark' : 'light') : choice)

/** What else has to change with the theme, such as the accent colour someone picked. */
let after: (t: Theme) => void = () => {}
export const onTheme = (f: (t: Theme) => void): void => { after = f }

/** Put the theme on the page. Safe to call any time (no-op outside a browser). */
export function applyTheme(choice: ThemeChoice): Theme {
  const dark = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)').matches : true
  const theme = resolveTheme(choice, dark)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
  }
  after(theme)
  return theme
}

export function saveChoice(choice: ThemeChoice): void {
  try { localStorage.setItem(THEME_KEY, choice) } catch { /* private mode: the choice lasts until the tab closes */ }
  applyTheme(choice)
}
export function loadChoice(): ThemeChoice {
  try { return readChoice(localStorage.getItem(THEME_KEY)) } catch { return 'auto' }
}
/** Follow the phone while Auto is selected. Returns a function that stops listening. */
export function watchSystem(): () => void {
  if (typeof matchMedia !== 'function') return () => {}
  const mq = matchMedia('(prefers-color-scheme: dark)')
  const on = () => { if (loadChoice() === 'auto') applyTheme('auto') }
  mq.addEventListener('change', on)
  return () => mq.removeEventListener('change', on)
}
