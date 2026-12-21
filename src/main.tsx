import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import './index.css'
import App from './App'
import { applyTheme, loadChoice, watchSystem } from './lib/theme'

applyTheme(loadChoice())
watchSystem()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
