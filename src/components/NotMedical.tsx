import { Link } from 'react-router-dom'

export const NOT_MEDICAL = 'Muscle App gives general information about training and food. It is not medical advice, and it does not replace your doctor.'
/** The plain notice, with the way to the whole page. */
export default function NotMedical() {
  return <p className="text-sm text-muted">{NOT_MEDICAL} <Link to="/safety" className="inline-flex min-h-11 items-center font-semibold text-accent underline">Health and safety</Link></p>
}
