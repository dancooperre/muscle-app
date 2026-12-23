import { useEffect } from 'react'
import { toastMs, useToast } from '../lib/toast'
import Icon from './Icon'

/** Shows what was just saved. The place for it is always there, so screen readers hear every new line. */
export default function Toast() {
  const { text, n } = useToast()
  useEffect(() => {
    if (!text) return
    const t = window.setTimeout(() => useToast.setState({ text: undefined }), toastMs(text))
    return () => clearTimeout(t)
  }, [text, n])
  return (
    <div role="status" className="safe-x pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[130] flex justify-center px-4">
      {text && <p key={n} className="rise mx-4 flex max-w-md items-start gap-2 rounded-2xl bg-text px-4 py-3 text-sm font-semibold text-bg shadow-lg"><Icon name="check" size={18} className="mt-0.5 shrink-0" strokeWidth={3} />{text}</p>}
    </div>
  )
}
