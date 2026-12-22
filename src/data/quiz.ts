import type { Profile } from '../lib/types'

export interface Option { value: string; label: string; hint?: string }
type P = Partial<Profile>

interface Base { id: string; title: string; hint?: string; when?: (p: P) => boolean }

export type Step = Base & (
  | { kind: 'units' }
  | { kind: 'choice'; key: keyof Profile; options: Option[]; bool?: boolean; num?: boolean }
  | { kind: 'multi'; key: keyof Profile; options: Option[]; none?: string; required?: boolean; exclusive?: string }
  | { kind: 'number'; key: 'age' | 'heightCm' | 'weightKg'; fallback: number; min: number; max: number }
  | { kind: 'chips'; key: 'platesKg' | 'dumbbellsKg' | 'kettlebellsKg'; kg: number[]; lb: number[]; fallbackKg: number[]; fallbackLb: number[] }
  | { kind: 'weekdays'; key: 'activeWhich' }
  | { kind: 'text'; key: 'dislikes' | 'activityOther' | 'name'; placeholder: string; required?: boolean }
  | { kind: 'connect'; key: 'calendarOther' | 'phoneOther' | 'remindOther'; target: 'calendar' | 'phone' | 'reminder'; label: string; placeholder: string }
)

const hasOther = (a?: string[]) => !!a?.includes('other')
const active = (p: P) => p.activeNow === true

export const steps: Step[] = [
  { id: 'name', kind: 'text', key: 'name', title: "What's your name?", hint: 'First name is fine. It stays on your phone.', placeholder: 'Your first name' },
  { id: 'units', kind: 'units', title: 'Which units do you use?', hint: 'You can switch any time in Settings.' },
  { id: 'sex', kind: 'choice', key: 'sex', title: 'Are you male or female?', hint: 'Used only for the calorie formula.', options: [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }] },
  { id: 'age', kind: 'number', key: 'age', title: 'How old are you?', fallback: 25, min: 14, max: 90 },
  { id: 'height', kind: 'number', key: 'heightCm', title: 'How tall are you?', fallback: 175, min: 120, max: 230 },
  { id: 'weight', kind: 'number', key: 'weightKg', title: 'What do you weigh now?', fallback: 65, min: 30, max: 250 },
  { id: 'goal', kind: 'choice', key: 'goal', title: 'What is your goal?', options: [
    { value: 'hard', label: 'Gain weight', hint: 'Skinny build, struggle to gain. +500 kcal a day.' },
    { value: 'lean', label: 'Build muscle and stay lean', hint: 'Gain muscle with little fat. +300 kcal a day.' },
    { value: 'cut', label: 'Build muscle and lose fat', hint: 'Carry extra weight? Lift, walk and eat a modest deficit.' }] },
  { id: 'level', kind: 'choice', key: 'level', title: 'How long have you trained?', options: [
    { value: 'new', label: 'New', hint: 'Under 3 months' },
    { value: 'beginner', label: 'Beginner', hint: '3 to 12 months' },
    { value: 'intermediate', label: 'Intermediate', hint: '1 to 3 years' },
    { value: 'advanced', label: 'Advanced', hint: '3+ years' }] },
  { id: 'focus', kind: 'choice', key: 'focus', title: 'What do you want to focus on?', hint: 'The focus area gets an extra set on every exercise.', options: [
    { value: 'upper', label: 'Upper body', hint: 'Chest, back, shoulders, arms' },
    { value: 'lower', label: 'Lower body', hint: 'Legs and glutes' },
    { value: 'both', label: 'Both equally' }] },
  { id: 'days', kind: 'choice', key: 'daysPerWeek', num: true, title: 'How many days a week can you lift?', options: [2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} days` })) },
  { id: 'warmMins', kind: 'choice', key: 'warmupMins', num: true, title: 'Minutes to warm up', hint: 'Easy cardio, moving stretches and light sets.', options: [0, 5, 10, 15, 20].map((n) => ({ value: String(n), label: n === 0 ? 'None' : `${n} min` })) },
  { id: 'workMins', kind: 'choice', key: 'workoutMins', num: true, title: 'Minutes for the workout', hint: 'We fit your exercises into this time and keep the big lifts.', options: [20, 30, 45, 60, 75, 90].map((n) => ({ value: String(n), label: `${n} min` })) },
  { id: 'coolMins', kind: 'choice', key: 'cooldownMins', num: true, title: 'Minutes to cool down', hint: 'A slow walk, then easy stretches.', options: [0, 5, 10, 15].map((n) => ({ value: String(n), label: n === 0 ? 'None' : `${n} min` })) },
  { id: 'checkTimes', kind: 'choice', key: 'checkTimes', bool: true, title: 'Should we check these times with you every Sunday?', hint: 'Your Sunday check-in can ask how much time you have next week.', options: [{ value: 'yes', label: 'Yes, ask me' }, { value: 'no', label: 'No, keep them the same' }] },
  { id: 'active', kind: 'choice', key: 'activeNow', bool: true, title: 'Do you work out now?', hint: 'We fit your lifting days around it.', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No, I am starting fresh' }] },
  { id: 'activities', kind: 'multi', key: 'activities', required: true, when: active, title: 'What do you do?', hint: 'Pick all that apply.', options: [
    { value: 'lifting', label: 'Lifting' }, { value: 'running', label: 'Running' }, { value: 'sports', label: 'Sports' },
    { value: 'bodyweight', label: 'Bodyweight' }, { value: 'classes', label: 'Classes' }, { value: 'other', label: 'Other' }] },
  { id: 'activityOther', kind: 'text', key: 'activityOther', required: true, when: (p) => active(p) && hasOther(p.activities), title: 'What else do you do?', placeholder: 'e.g. climbing, swimming' },
  { id: 'activeDays', kind: 'choice', key: 'activeDays', num: true, when: active, title: 'How many days a week?', options: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: n === 1 ? '1 day' : `${n} days` })) },
  { id: 'activeWhich', kind: 'weekdays', key: 'activeWhich', when: active, title: 'Which days?', hint: 'Optional. We keep lifting off these days where we can.' },
  { id: 'activeMins', kind: 'choice', key: 'activeMins', num: true, when: active, title: 'How long is each session?', options: [20, 30, 45, 60, 90, 120].map((n) => ({ value: String(n), label: `${n} min` })) },
  { id: 'liftOnTop', kind: 'choice', key: 'liftOnTop', when: (p) => active(p) && (p.activities ?? []).some((a) => a !== 'lifting'), title: 'Do you also want these lifting workouts on top of that?', options: [
    { value: 'yes', label: 'Yes', hint: 'Lifting days avoid your sports days' },
    { value: 'lighter', label: 'Yes, on lighter days', hint: 'Shorter lifting sessions can share a sports day' },
    { value: 'no', label: 'No', hint: 'Just plan my eating around my sport' }] },
  { id: 'equipment', kind: 'multi', key: 'equipment', required: true, exclusive: 'bodyweight', title: 'What equipment do you have access to?', hint: 'Pick all that apply. Bodyweight moves like push-ups and planks are always in your plan.', options: [
    { value: 'barbell', label: 'Barbell and plates' }, { value: 'dumbbells', label: 'Dumbbells' },
    { value: 'machines', label: 'Gym machines', hint: 'Leg press, chest press, lat pulldown' }, { value: 'cables', label: 'Cable machine' },
    { value: 'bands', label: 'Resistance bands' }, { value: 'kettlebells', label: 'Kettlebells' }, { value: 'pullup', label: 'Pull-up bar' },
    { value: 'bodyweight', label: 'None of these, bodyweight only', hint: 'We build the whole plan from bodyweight exercises' }] },
  { id: 'plates', kind: 'chips', key: 'platesKg', when: (p) => !!p.equipment?.includes('barbell'), title: 'Which plates do you own?', hint: 'In {w}. Weights are rounded to what you can load.',
    kg: [1.25, 2.5, 5, 10, 15, 20, 25], lb: [2.5, 5, 10, 25, 35, 45], fallbackKg: [1.25, 2.5, 5, 10, 20], fallbackLb: [2.5, 5, 10, 25, 45] },
  { id: 'dumbbells', kind: 'chips', key: 'dumbbellsKg', when: (p) => !!p.equipment?.includes('dumbbells'), title: 'Which dumbbells do you own?', hint: 'In {w}, one of each.',
    kg: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40], lb: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100],
    fallbackKg: [4, 6, 8, 10, 12, 16, 20], fallbackLb: [10, 15, 20, 25, 35, 45] },
  { id: 'kettlebells', kind: 'chips', key: 'kettlebellsKg', when: (p) => !!p.equipment?.includes('kettlebells'), title: 'Which kettlebells do you own?', hint: 'In {w}, one of each.',
    kg: [4, 8, 12, 16, 20, 24, 28, 32], lb: [10, 15, 20, 25, 30, 35, 44, 53, 62, 70],
    fallbackKg: [8, 12, 16], fallbackLb: [15, 25, 35] },
  { id: 'injuries', kind: 'multi', key: 'injuries', title: 'Any injuries or sore spots?', hint: 'We skip moves that hit them.', none: 'None', options: [
    { value: 'shoulder', label: 'Shoulder' }, { value: 'lower back', label: 'Lower back' }, { value: 'knee', label: 'Knee' },
    { value: 'wrist', label: 'Wrist' }, { value: 'elbow', label: 'Elbow' }] },
  { id: 'appetite', kind: 'choice', key: 'appetite', title: 'How is your appetite?', options: [
    { value: 'small', label: 'Small', hint: 'I feel full fast' }, { value: 'normal', label: 'Normal' }, { value: 'big', label: 'Big', hint: 'I can eat a lot' }] },
  { id: 'meals', kind: 'choice', key: 'meals', num: true, title: 'How many meals a day do you eat?', options: [2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} meals` })) },
  { id: 'budget', kind: 'choice', key: 'budget', title: 'What is your food budget?', options: [
    { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'No limit' }] },
  { id: 'diet', kind: 'choice', key: 'dairyFree', bool: true, title: 'Do you need dairy-free food?', hint: 'Lactose intolerant or vegan.', options: [{ value: 'no', label: 'No, dairy is fine' }, { value: 'yes', label: 'Yes, dairy-free' }] },
  { id: 'dislikes', kind: 'text', key: 'dislikes', title: 'Any foods you dislike?', hint: 'Optional. Separate with commas.', placeholder: 'e.g. bananas, oats' },
  { id: 'phone', kind: 'choice', key: 'phone', title: 'Which phone do you use?', hint: 'So reminders work the right way.', options: [{ value: 'iphone', label: 'iPhone' }, { value: 'android', label: 'Android' }, { value: 'other', label: 'Other', hint: 'Type its name' }] },
  { id: 'phoneOther', kind: 'connect', key: 'phoneOther', target: 'phone', when: (p) => p.phone === 'other', title: 'Which phone is it?', hint: 'We check it can show notifications.', label: 'Phone make or model', placeholder: 'e.g. Fairphone 5' },
  { id: 'calendar', kind: 'choice', key: 'calendar', title: 'Which calendar do you use?', options: [{ value: 'google', label: 'Google Calendar' }, { value: 'apple', label: 'Apple Calendar' }, { value: 'outlook', label: 'Outlook Calendar' }, { value: 'other', label: 'Other calendar', hint: 'Type its name' }, { value: 'none', label: 'None, keep my plan in the app' }] },
  { id: 'calendarOther', kind: 'connect', key: 'calendarOther', target: 'calendar', when: (p) => p.calendar === 'other', title: 'Which calendar is it?', hint: 'Type its name and tap Connect.', label: 'Calendar name', placeholder: 'e.g. Fantastical, Proton Calendar' },
  { id: 'remindMethods', kind: 'multi', key: 'remindMethods', required: true, exclusive: 'off', title: 'How should we remind you?', hint: 'Choose all that apply. Off can not be combined with anything else.', options: [
    { value: 'push', label: 'Phone notifications' }, { value: 'calendar', label: 'Calendar alerts' },
    { value: 'inapp', label: 'In app', hint: 'Banners when you open the app' },
    { value: 'other', label: 'Other', hint: 'Type its name' }, { value: 'off', label: 'Off' }] },
  { id: 'remindOther', kind: 'connect', key: 'remindOther', target: 'reminder', when: (p) => !!p.remindMethods?.includes('other'), title: 'Which reminder app?', hint: 'Type its name and tap Connect.', label: 'Reminder app name', placeholder: 'e.g. Todoist, Reminders' },
  { id: 'remindCount', kind: 'choice', key: 'remindCount', title: 'How many reminders?', options: [
    { value: 'morning', label: 'Morning plan only' }, { value: 'workouts', label: 'Plan plus workouts' }, { value: 'everything', label: 'Everything' }] },
]

// ---------------------------------------------------------------------------------------
// Screens: what the person actually sees. Related questions share one screen so the quiz
// takes fewer taps. Every question keeps its own id and answer, so Settings, the answers list
// and the plan do not change.
// ---------------------------------------------------------------------------------------
export interface QuizScreen { id: string; title: string; hint?: string; members: Step[] }

type Entry = string | { id: string; title: string; hint?: string; ids: string[] }
const LAYOUT: Entry[] = [
  { id: 'start', title: 'Let’s get to know you', hint: 'Your name stays on your phone.', ids: ['name', 'units'] },
  { id: 'body', title: 'About your body', hint: 'Used only for your calorie and protein targets.', ids: ['sex', 'age', 'height', 'weight'] },
  { id: 'goal', title: 'Your goal and experience', ids: ['goal', 'level', 'focus'] },
  { id: 'week', title: 'Your training week', ids: ['days', 'warmMins', 'workMins', 'coolMins', 'checkTimes', 'active'] },
  'activities', 'activityOther', 'activeDays', 'activeWhich', 'activeMins', 'liftOnTop',
  'equipment', 'plates', 'dumbbells', 'kettlebells', 'injuries',
  { id: 'food', title: 'Food and appetite', hint: 'Pick what is closest. You can change it later.', ids: ['appetite', 'meals', 'budget', 'diet', 'dislikes'] },
  { id: 'phoneCal', title: 'Your phone and calendar', hint: 'So reminders work the right way.', ids: ['phone', 'calendar'] },
  'phoneOther', 'calendarOther',
  { id: 'remind', title: 'Reminders', hint: 'Choose how and how often. You can change this any time.', ids: ['remindMethods', 'remindCount'] },
  'remindOther',
]

const byId = (id: string): Step => {
  const s = steps.find((x) => x.id === id)
  if (!s) throw new Error(`Unknown quiz step ${id}`)
  return s
}

export const screens: QuizScreen[] = LAYOUT.map((e) =>
  typeof e === 'string'
    ? { id: e, title: byId(e).title, hint: byId(e).hint, members: [byId(e)] }
    : { id: e.id, title: e.title, hint: e.hint, members: e.ids.map(byId) })

/** The screens to show for this person: members whose conditions fail are dropped, empty screens vanish. */
export function visibleScreens(p: Partial<Profile>): QuizScreen[] {
  return screens
    .map((sc) => ({ ...sc, members: sc.members.filter((m) => !m.when || m.when(p)) }))
    .filter((sc) => sc.members.length > 0)
}

/** The screen that asks a given question (used by Settings links such as ?edit=age). */
export const screenOf = (stepId: string): QuizScreen | undefined => screens.find((sc) => sc.members.some((m) => m.id === stepId))
