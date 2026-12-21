import { migrateRemindStyle } from './reminders'

/** Upgrade saved data from older versions without losing any answers. */
export function migrateState(old: unknown, version: number): Record<string, unknown> {
  const s = { ...((old ?? {}) as Record<string, unknown>) }
  if (version < 2) {
    s.unitsSet = !!s.done
    s.connections = {}
    if (!s.done) s.step = 0
  }
  if (version < 3) {
    const profile = { ...((s.profile ?? {}) as Record<string, unknown>) }
    if ('remindStyle' in profile) {
      const methods = migrateRemindStyle(profile.remindStyle as string)
      if (methods.length) profile.remindMethods = methods
      delete profile.remindStyle
    }
    s.profile = profile
    s.logs = []
    s.weeks = {}
    if (!s.done) s.step = 0
  }
  if (version < 4) {
    s.sessions = s.sessions ?? {}
    s.progress = s.progress ?? {}
    s.swaps = s.swaps ?? {}
    s.moves = s.moves ?? {}
  }
  if (version < 5) {
    // equipment: "bodyweight" is now the exclusive "None of these" marker; gym machines users also get cables
    const prof = s.profile as { equipment?: string[] } | undefined
    if (prof?.equipment) {
      const gear = prof.equipment.filter((g) => g !== 'bodyweight')
      if (gear.includes('machines') && !gear.includes('cables')) gear.push('cables')
      prof.equipment = gear.length ? gear : ['bodyweight']
    }
  }
  if (version < 6) {
    // the quiz now has fewer, combined screens, so an unfinished quiz restarts at the first screen (answers are kept)
    if (!s.done) s.step = 0
  }
  return s
}
