import RULES from '../data/rules.json'
import { stemOf } from './stem'

/**
 * The ages and stopped ingredients that follow the law or health advice. They live in src/data/rules.json, so they can be changed
 * on GitHub from a phone, with no code. Stopped things are never suggested to anyone, for example after a ban or a recall.
 */
export const AGES = RULES.ages
export const LAWS = RULES.laws
export const REVIEWED = RULES.reviewed
export const STOPPED: readonly string[] = RULES.stopped
export const oldEnough = (age: number | undefined, what: keyof typeof AGES): boolean => age === undefined || age >= AGES[what]

const toks = (t: string) => ` ${t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(stemOf).join(' ')} `
/** True when the text names something on the stopped list, whole words only, singular or plural. */
export const isStopped = (text: string, list: readonly string[] = STOPPED): boolean => list.length > 0 && list.some((w) => toks(w).trim() !== '' && toks(text).includes(toks(w)))
