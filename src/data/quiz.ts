import { TRAIN_TIMES } from '../lib/traintimes'
import { ALLERGENS } from '../lib/allergens'
import { EATS, isVegan } from '../lib/diet'
import { closedWhy, goalsFor, GOALS, openGoals } from '../lib/goals'
import { GOAL_LABEL } from '../lib/nutrition'
import type { Goal, Profile } from '../lib/types'

type P = Partial<Profile>
/** `when` leaves an option out for people it does not fit. */
export interface Option { value: string; label: string; hint?: string; when?: (p: P) => boolean }
export const optionsFor = (options: Option[], p: P): Option[] => options.filter((o) => !o.when || o.when(p))

interface Base { id: string; title: string; hint?: string; when?: (p: P) => boolean; /** what is not in the list for them, and why */ closed?: (p: P) => { label: string; why: string }[] }

export type Step = Base & (
  | { kind: 'units' }
  | { kind: 'birth'; key: 'birth' }
  | { kind: 'choice'; key: keyof Profile; options: Option[]; bool?: boolean; num?: boolean }
  | { kind: 'multi'; key: keyof Profile; options: Option[]; none?: string; required?: boolean; exclusive?: string }
  | { kind: 'number'; key: 'heightCm' | 'weightKg'; fallback: number; min: number; max: number }
  | { kind: 'chips'; key: 'platesKg' | 'dumbbellsKg' | 'kettlebellsKg'; kg: number[]; lb: number[]; fallbackKg: number[]; fallbackLb: number[] }
  | { kind: 'gear'; key: 'gear' }
  | { kind: 'sport'; key: 'sport' }
  | { kind: 'tastes'; key: 'foodsLiked' }
  | { kind: 'weekdays'; key: 'availableDays' }
  | { kind: 'text'; key: 'dislikes' | 'allergyOther' | 'activityOther' | 'name'; placeholder: string; required?: boolean }
  | { kind: 'connect'; key: 'calendarOther' | 'phoneOther' | 'remindOther'; target: 'calendar' | 'phone' | 'reminder'; label: string; placeholder: string }
)

const adult = (p: P) => (p.age ?? 18) >= 18
const teen = (p: P) => !adult(p)
const fits = (g: Goal) => (p: P) => goalsFor(p.age).includes(g)

const hasOther = (a?: string[]) => !!a?.includes('other')
const active = (p: P) => p.activeNow === true

export const steps: Step[] = [
  { id: 'age', kind: 'birth', key: 'birth', title: 'When were you born?', hint: 'Your plan depends on your age. This stays on your phone.' },
  { id: 'name', kind: 'text', key: 'name', title: "What's your name?", hint: 'First name is fine. It stays on your phone.', placeholder: 'Your first name' },
  { id: 'units', kind: 'units', title: 'Which units do you use?', hint: 'You can switch any time in Settings.' },
  { id: 'sex', kind: 'choice', key: 'sex', title: 'Are you male or female?', hint: 'Used only for the calorie formula.', options: [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }] },
  { id: 'height', kind: 'number', key: 'heightCm', title: 'How tall are you?', fallback: 175, min: 120, max: 230 },
  { id: 'weight', kind: 'number', key: 'weightKg', title: 'What do you weigh now?', fallback: 65, min: 30, max: 250 },
  { id: 'goal', kind: 'choice', key: 'goal', title: 'What is your goal?', options: [
    { value: 'hard', label: 'Gain weight', hint: 'Skinny build, struggle to gain. +500 kcal a day.', when: adult },
    { value: 'hard', label: 'Gain weight', hint: 'Skinny build, struggle to gain. Bigger meals and more snacks, every day.', when: (p) => teen(p) && fits('hard')(p) },
    { value: 'max', label: 'Max bulk', hint: 'Gain a lot of weight and a lot of muscle. Lots of carbs and protein, +600 kcal a day.', when: adult },
    { value: 'max', label: 'Max bulk', hint: 'The biggest plan for ages 14 to 17. Lots of real food with carbs and protein.', when: (p) => teen(p) && fits('max')(p) },
    { value: 'lean', label: 'Build muscle and stay lean', hint: 'Gain muscle with little fat. +300 kcal a day.', when: adult },
    { value: 'lean', label: 'Build muscle and stay lean', hint: 'Gain muscle with little fat. A little more food every day.', when: (p) => !adult(p) },
    { value: 'same', label: 'Gain muscle, same weight', hint: 'Eat what you burn, with lots of protein, and lift 3 to 4 days. Watch your waist and your lifts, not the scale.', when: fits('same') },
    { value: 'cut', label: 'Build muscle and lose fat', hint: 'Carry extra weight? Lift, walk and eat a modest deficit.', when: (p) => openGoals(p).includes('cut') }],
    closed: (p) => GOALS.flatMap((g) => { const why = closedWhy(g, p); return why ? [{ label: GOAL_LABEL[g], why }] : [] }) },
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
  { id: 'available', kind: 'weekdays', key: 'availableDays', title: 'What days are you available to work out?', hint: 'We only plan workouts on these days.' },
  { id: 'trainTimes', kind: 'multi', key: 'trainTimes', required: true, exclusive: 'any', title: 'When do you like to work out?', hint: 'Tick all that you like. We suggest workout times that fit.', options: TRAIN_TIMES },
  { id: 'warmMins', kind: 'choice', key: 'warmupMins', num: true, title: 'Minutes to warm up', hint: 'Easy cardio, moving stretches and light sets.', options: [0, 5, 10, 15, 20].map((n) => ({ value: String(n), label: n === 0 ? 'None' : `${n} min` })) },
  { id: 'workMins', kind: 'choice', key: 'workoutMins', num: true, title: 'Minutes for the workout', hint: 'We fit your exercises into this time and keep the big lifts.', options: [20, 30, 45, 60, 75, 90].map((n) => ({ value: String(n), label: `${n} min` })) },
  { id: 'coolMins', kind: 'choice', key: 'cooldownMins', num: true, title: 'Minutes to cool down', hint: 'A slow walk, then easy stretches.', options: [0, 5, 10, 15].map((n) => ({ value: String(n), label: n === 0 ? 'None' : `${n} min` })) },
  { id: 'checkTimes', kind: 'choice', key: 'checkTimes', bool: true, title: 'Should we check these times with you every Sunday?', hint: 'Your Sunday check-in can ask how much time you have next week.', options: [{ value: 'yes', label: 'Yes, ask me' }, { value: 'no', label: 'No, keep them the same' }] },
  { id: 'active', kind: 'choice', key: 'activeNow', bool: true, title: 'Do you play a sport or train outside this program?', hint: 'It does not change your schedule. It gives you an "I\'m spent today" button.', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  { id: 'activities', kind: 'multi', key: 'activities', required: true, when: active, title: 'Which one?', hint: 'Pick all that apply.', options: [
    { value: 'lifting', label: 'Lifting or powerlifting' }, { value: 'running', label: 'Running' }, { value: 'sports', label: 'Sports, dance or cheer' },
    { value: 'bodyweight', label: 'Bodyweight' }, { value: 'classes', label: 'Classes' }, { value: 'other', label: 'Other' }] },
  { id: 'activityOther', kind: 'text', key: 'activityOther', required: true, when: (p) => active(p) && hasOther(p.activities), title: 'What else do you do?', placeholder: 'e.g. climbing, swimming' },
  { id: 'sport', kind: 'sport', key: 'sport', when: (p) => active(p) && !!p.activities?.some((a) => a === 'sports' || a === 'running' || a === 'classes' || a === 'other'), title: 'Which sport, and which position?', hint: 'Every position needs something else. We show you what to work on. You can skip this.' },
  { id: 'equipment', kind: 'gear', key: 'gear', title: 'What equipment do you have access to?', hint: 'We only plan with what you tick. Bodyweight moves like push-ups and planks always work.' },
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
  { id: 'allergies', kind: 'multi', key: 'allergies', none: 'None', title: 'Are you allergic to any of these?', hint: 'Tick all that apply, or keep None.', options: Object.entries(ALLERGENS).map(([value, a]) => ({ value, label: a.label, hint: a.hint })) },
  { id: 'allergyOther', kind: 'text', key: 'allergyOther', title: 'Allergic to anything else?', hint: 'Optional. Separate with commas. If a food has ever made you very sick, always read the label and follow your doctor.', placeholder: 'For example kiwi, corn, latex' },
  { id: 'appetite', kind: 'choice', key: 'appetite', title: 'How is your appetite?', options: [
    { value: 'small', label: 'Small', hint: 'I feel full fast' }, { value: 'normal', label: 'Normal' }, { value: 'big', label: 'Big', hint: 'I can eat a lot' }] },
  { id: 'meals', kind: 'choice', key: 'meals', num: true, title: 'How many meals a day do you eat?', options: [2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} meals` })) },
  { id: 'budget', kind: 'choice', key: 'budget', title: 'What is your food budget?', options: [
    { value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'No limit' }] },
  { id: 'eats', kind: 'choice', key: 'eats', title: 'How do you eat?', hint: 'Every shake, meal, snack and tip follows this.', options: EATS },
  { id: 'diet', kind: 'choice', key: 'dairyFree', bool: true, when: (p) => !isVegan(p), title: 'Do you need dairy-free food?', hint: 'We leave out milk, cheese, yogurt and butter.', options: [{ value: 'no', label: 'No, dairy is fine' }, { value: 'yes', label: 'Yes, dairy-free' }] },
  { id: 'dislikes', kind: 'text', key: 'dislikes', title: 'Any foods you dislike?', hint: 'Optional. Separate with commas.', placeholder: 'e.g. bananas, oats' },
  { id: 'tastes', kind: 'choice', key: 'tastes', title: 'Do you like most foods, or only some?', hint: 'Your meal plan follows this.', options: [
    { value: 'most', label: 'Most foods' }, { value: 'some', label: 'Only some' }] },
  { id: 'foodsLiked', kind: 'tastes', key: 'foodsLiked', when: (p) => p.tastes === 'some', title: 'Which foods do you like?', hint: 'Tick all that you like. Your meal plan stays with these.' },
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
  { id: 'start', title: 'Let’s get to know you', hint: 'Your answers stay on your phone.', ids: ['age', 'name', 'units'] },
  { id: 'body', title: 'About your body', hint: 'Used only for your calorie and protein targets.', ids: ['sex', 'height', 'weight'] },
  { id: 'goal', title: 'Your goal and experience', ids: ['goal', 'level', 'focus'] },
  { id: 'week', title: 'Your training week', ids: ['days', 'available', 'trainTimes', 'warmMins', 'workMins', 'coolMins', 'checkTimes', 'active'] },
  'activities', 'activityOther', 'sport',
  'equipment', 'plates', 'dumbbells', 'kettlebells', 'injuries',
  { id: 'allergy', title: 'Food allergies', hint: 'We leave these out of every shake, meal and tip.', ids: ['allergies', 'allergyOther'] },
  { id: 'food', title: 'Food and appetite', hint: 'Pick what is closest. You can change it later.', ids: ['appetite', 'meals', 'budget', 'eats', 'diet', 'dislikes', 'tastes'] },
  'foodsLiked',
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
