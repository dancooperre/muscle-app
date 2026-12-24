import { Card, LinkButton } from './ui'

/** The app is new and changes often. Shown on the first page, in Settings and where people connect a calendar. */
export default function Testing({ calendar }: { calendar?: boolean }) {
  return (
    <Card tone="flat">
      <h2 className="font-bold">This app is still in testing</h2>
      <p className="mt-1 text-sm text-muted">{calendar ? 'Google may say the app is not verified yet. That is normal while we test. It only makes its own Muscle App calendar for your workouts, and can not see your other events.' : 'It gets better and changes over time. You can help: tell us what does not work, or what you miss.'}</p>
      <LinkButton to="/feedback" size="sm" icon="edit" className="mt-3">Help make it better</LinkButton>
    </Card>
  )
}
