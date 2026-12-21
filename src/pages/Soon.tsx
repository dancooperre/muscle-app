import { Card, Page } from '../components/ui'
export default function Soon({ title, step, text }: { title: string; step: number; text: string }) {
  return (
    <Page title={title}>
      <Card><p className="font-semibold">Coming in Step {step}</p><p className="mt-1 text-sm text-muted">{text}</p></Card>
    </Page>
  )
}
