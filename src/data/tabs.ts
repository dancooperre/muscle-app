import type { IconName } from '../components/Icon'

/** The bottom bar, and the settings behind the gear at the top right. A test checks that each of these has help text and a stop in the walkthrough. */
export const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/plan', label: 'Plan', icon: 'plan' },
  { to: '/workout', label: 'Workout', icon: 'workout' },
  { to: '/exercises', label: 'Exercises', icon: 'list' },
  { to: '/eat', label: 'Eat', icon: 'eat' },
  { to: '/progress', label: 'Progress', icon: 'progress' },
  { to: '/more', label: 'Settings', icon: 'gear' },
]
/** The parts of the Settings page, in order. The page itself is built with these ids. */
export const SETTINGS = {
  plan: 'Your plan', times: 'Workout times', gym: 'Gym mode', checks: 'Check-in and badges', data: 'Your data', updates: 'App updates', training: 'Training',
  look: 'Appearance', units: 'Units', phone: 'Phone and calendar', reminders: 'Reminders', erase: 'Danger zone',
} as const
export type SettingId = keyof typeof SETTINGS
