import { addDays, parseYmd, ymd } from './week'

/**
 * A short check before the first workout. It only sorts people into "go ahead" and "ask your doctor first", and gives no advice.
 * What they ticked is never saved, only the day and whether they should ask. Sources are on Credits.
 */
export interface HealthCheck { /** when they answered */ at: string; /** something was true for them, so they should ask first */ see: boolean; /** when they said their doctor agreed */ ok?: string }

export type HealthId = 'heart' | 'signs' | 'pregnant' | 'injury' | 'illness' | 'told'
export const HEALTH: { id: HealthId; label: string; hint: string; /** extra things to ask or know */ ask?: string }[] = [
  { id: 'heart', label: 'A heart problem or high blood pressure', hint: 'Now or in the past, or you take medicine for it', ask: 'Which weights and how much effort are safe for my heart?' },
  { id: 'signs', label: 'Chest pain, fainting or dizzy spells', hint: 'Or you run out of breath with little effort', ask: 'What causes this, and do I need a test before I train?' },
  { id: 'pregnant', label: 'Pregnant, or had a baby not long ago', hint: 'Your body needs other exercises and other food now', ask: 'Which exercises should I change, and how much should I eat?' },
  { id: 'injury', label: 'An injury or a recent operation', hint: 'Or a bone or joint problem that still bothers you', ask: 'Which moves should I leave out, and for how long?' },
  { id: 'illness', label: 'A long-term illness', hint: 'Such as diabetes, asthma, kidney disease or seizures, or cancer treatment now or as a child', ask: 'Do my illness or my medicines change how I should train and eat?' },
  { id: 'told', label: 'A doctor told me to limit exercise', hint: 'For any reason' },
]
export const ASK_ALL = ['Can I lift weights and do cardio?', 'Is there a weight, a move or a level of effort I should stay under?', 'Which signs mean that I should stop?']
export const askFor = (ids: readonly HealthId[]): string[] => [...ASK_ALL, ...HEALTH.flatMap((x) => (x.ask && ids.includes(x.id) ? [x.ask] : []))]
export const STOP_SIGNS = ['Chest pain, or pain in your jaw, neck or arm', 'Feeling faint or dizzy', 'Trouble breathing', 'Sudden or sharp pain'] as const
export const EMERGENCY = 'If chest pain or trouble breathing does not go away with rest, call 911 or your local emergency number.'

const AGAIN_DAYS = 365
/** Never asked, or more than a year ago. */
export const healthDue = (h: HealthCheck | undefined, today: string): boolean => !h || ymd(addDays(parseYmd(h.at), AGAIN_DAYS)) <= today
export const mayStart = (h: HealthCheck | undefined, today: string): boolean => !healthDue(h, today) && (!h!.see || !!h!.ok)

const day = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T00:00:00`).getTime())
export function cleanHealth(v: unknown): HealthCheck | undefined {
  if (typeof v !== 'object' || v === null) return undefined
  const { at, see, ok } = v as Record<string, unknown>
  return day(at) && typeof see === 'boolean' ? { at, see, ...(see && day(ok) ? { ok } : {}) } : undefined
}
