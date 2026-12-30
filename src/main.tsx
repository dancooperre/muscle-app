import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import './index.css'
import App from './App'
import { applyLook } from './lib/look'
import { festiveNow, onTry } from './lib/festive'
import { season } from './lib/holidays'
import { trimCss } from './data/trims'
import { applyTheme, loadChoice, onTheme, watchSystem } from './lib/theme'
import { useStore } from './store'

import { SIMPLE } from './lib/simple'
import { registerSW } from './lib/pwa'

const paint = () => applyTheme(loadChoice())
onTheme((t) => { const { look } = useStore.getState(), f = festiveNow(look); applyLook(look, t, f && season(f).look); for (const [k, v] of Object.entries(trimCss(f))) { if (v) document.documentElement.style.setProperty(k, v); else document.documentElement.style.removeProperty(k) } })
paint()
useStore.subscribe((s, old) => { if (s.look !== old.look) paint() })
onTry(paint)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') paint() }) // a holiday look comes and goes at midnight
if (!SIMPLE) registerSW() // the test version is always the newest one
watchSystem()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
