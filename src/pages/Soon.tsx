import { Card, Screen } from '../components/ui'
import Icon, { type IconName } from '../components/Icon'

export default function Soon({ title, step, text, icon = 'target' }: { title: string; step: number; text: string; icon?: IconName }) {
  return (
    <Screen title={title}>
      <Card className="flex flex-col items-center py-10 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-accent/15 text-accent"><Icon name={icon} size={28} /></span>
        <p className="mt-4 text-lg font-bold">Coming in Step {step}</p>
        <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>
      </Card>
    </Screen>
  )
}
