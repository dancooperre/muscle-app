/** What it is, now, and new. */
export type Line = [string, string, string]
/** Old and new next to each other. What changes is bold. */
export default function Compare({ rows }: { rows: Line[] }) {
  return (
    <table className="mt-3 w-full table-fixed text-left text-sm">
      <thead><tr className="text-muted"><th className="w-[28%] py-1 font-medium"><span className="sr-only">What</span></th><th className="py-1 font-medium">Now</th><th className="py-1 font-medium">New</th></tr></thead>
      <tbody>{rows.map(([k, a, b]) => <tr key={k} className="border-t border-line align-top"><th scope="row" className="py-2 pr-2 font-medium text-muted">{k}</th><td className="py-2 pr-2 [overflow-wrap:anywhere]">{a}</td><td className={a === b ? 'py-2' : 'py-2 font-bold'}>{b}</td></tr>)}</tbody>
    </table>
  )
}
