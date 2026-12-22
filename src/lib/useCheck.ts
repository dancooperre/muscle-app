import { useMemo } from 'react'
import { useStore } from '../store'
import { programWeek } from './program'
import { bigLiftTrend } from './records'
import type { Profile } from './types'
import { weekKey, ymd } from './week'
import { weeklyCheck, type CheckInput } from './weekcheck'

/** This week's weight check, worked out from everything that is saved. */
export function useCheck(p: Profile, date = ymd(new Date())) {
  const { weights, waists, tuning, sessions, programStart } = useStore()
  return useMemo(() => {
    const key = weekKey(new Date())
    const input: CheckInput = { p, tuning, weights, waists, lifts: bigLiftTrend(sessions, date), programStart, week: programWeek(programStart ?? key, key), date }
    return { input, check: weeklyCheck(input) }
  }, [p, date, weights, waists, tuning, sessions, programStart])
}
