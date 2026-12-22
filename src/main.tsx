import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import './index.css'
import App from './App'
import { applyLook } from './lib/look'
import { applyTheme, loadChoice, onTheme, watchSystem } from './lib/theme'
import { useStore } from './store'

import { registerSW } from './lib/pwa'

const paint = () => applyTheme(loadChoice())
onTheme((t) => applyLook(useStore.getState().look, t))
paint()
useStore.subscribe((s, old) => { if (s.look !== old.look) paint() })
registerSW()
watchSystem()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
