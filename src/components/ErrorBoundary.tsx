import { Component, type ReactNode } from 'react'

/** If a screen ever crashes, show a way out instead of a blank page. Nothing is deleted without a tap. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(e: unknown) { console.error('App error', e) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
        <h1 className="text-2xl font-extrabold">Something went wrong</h1>
        <p className="text-muted">Your data is still saved on this phone. Try again first.</p>
        <button className="min-h-12 rounded-2xl bg-accent px-5 font-bold text-accent-ink" onClick={() => { location.hash = '#/'; location.reload() }}>Try again</button>
        <button className="min-h-12 rounded-2xl border border-line bg-surface px-5 font-semibold"
          onClick={() => { if (confirm('This deletes all your saved answers and workouts on this phone. Continue?')) { localStorage.removeItem('muscle-app'); localStorage.removeItem('muscle-kroger'); location.hash = '#/'; location.reload() } }}>
          Reset all data
        </button>
      </main>
    )
  }
}
