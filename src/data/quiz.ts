import type { Profile } from '../lib/types'

export interface Option { value: string; label: string; hint?: string }

export type Step =
  | { id: string; kind: 'choice'; key: keyof Profile; title: string; hint?: string; options: Option[]; bool?: boolean; num?: boolean }
  | { id: string; kind: 'multi'; key: keyof Profile; title: string; hint?: string; options: Option[]; none?: string }
  | { id: string; kind: 'number'; key: 'age' | 'heightCm' | 'weightKg'; title: string; hint?: string; fallback: number; min: number; max: number }
  | { id: string; kind: 'chips'; key: 'platesKg' | 'dumbbellsKg'; title: string; hint?: string; values: number[]; fallback: number[] }
  | { id: string; kind: 'text'; key: 'dislikes'; title: string; hint?: string; placeholder: string }

export const PLATES = [1.25, 2.5, 5, 10, 15, 20, 25]
export const DUMBBELLS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40]

export const steps: Step[] = [
  { id: 'sex', kind: 'choice', key: 'sex', title: 'Are you male or female?', hint: 'Used only for the calorie formula.', options: [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }] },
  { id: 'age', kind: 'number', key: 'age', title: 'How old are you?', fallback: 25, min: 14, max: 90 },
  { id: 'height', kind: 'number', key: 'heightCm', title: 'How tall are you?', fallback: 175, min: 120, max: 230 },
  { id: 'weight', kind: 'number', key: 'weightKg', title: 'What do you weigh now?', fallback: 65, min: 30, max: 250 },
  { id: 'goal', kind: 'choice', key: 'goal', title: 'What is your goal?', options: [
    { value: 'lean', label: 'Lean bulk', hint: 'Gain muscle with little fat. +300 kcal a day.' },
    { value: 'hard', label: 'Hard gainer', hint: 'Skinny build, struggle to gain. +500 kcal a day.' }] },
  { id: 'level', kind: 'choice', key: 'level', title: 'How long have you trained?', options: [
    { value: 'new', label: 'New', hint: 'Under 3 months' },
    { value: 'beginner', label: 'Beginner', hint: '3 to 12 months' },
    { value: 'intermediate', label: 'Intermediate', hint: '1 to 3 years' },
    { value: 'advanced', label: 'Advanced', hint: '3+ years' }] },
  { id: 'days', kind: 'choice', key: 'daysPerWeek', num: true, title: 'How many days a week can you train?', options: [2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} days` })) },
  { id: 'mins', kind: 'choice', key: 'sessionMins', num: true, title: 'How long can each session be?', options: [30, 45, 60, 90].map((n) => ({ value: String(n), label: `${n} min` })) },
  { id: 'equipment', kind: 'multi', key: 'equipment', title: 'What equipment do you have?', hint: 'Pick all that apply.', options: [
    { value: 'barbell', label: 'Barbell and plates' }, { value: 'dumbbells', label: 'Dumbbells' },
    { value: 'machines', label: 'Gym machines and cables' }, { value: 'bodyweight', label: 'Just my body' }] },
  { id: 'plates', kind: 'chips', key: 'platesKg', title: 'Which plates do you own?', hint: 'In kg. Weights are rounded to what you can load.', values: PLATES, fallback: [1.25, 2.5, 5, 10, 20] },
  { id: 'dumbbells', kind: 'chips', key: 'dumbbellsKg', title: 'Which dumbbells do you own?', hint: 'In kg, one of each.', values: DUMBBELLS, fallback: [4, 6, 8, 10, 12, 16, 20] },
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
  { id: 'phone', kind: 'choice', key: 'phone', title: 'Which phone do you use?', hint: 'So reminders work the right way.', options: [{ value: 'iphone', label: 'iPhone' }, { value: 'android', label: 'Android' }, { value: 'other', label: 'Other' }] },
  { id: 'calendar', kind: 'choice', key: 'calendar', title: 'Which calendar do you use?', options: [{ value: 'google', label: 'Google' }, { value: 'apple', label: 'Apple' }, { value: 'outlook', label: 'Outlook' }, { value: 'none', label: 'None' }] },
  { id: 'remindStyle', kind: 'choice', key: 'remindStyle', title: 'How should we remind you?', options: [
    { value: 'push', label: 'Phone notifications' }, { value: 'calendar', label: 'Calendar alerts' },
    { value: 'inapp', label: 'In-app only', hint: 'Banners when you open the app' }, { value: 'off', label: 'Off' }] },
  { id: 'remindCount', kind: 'choice', key: 'remindCount', title: 'How many reminders?', options: [
    { value: 'morning', label: 'Morning plan only' }, { value: 'workouts', label: 'Plan plus workouts' }, { value: 'everything', label: 'Everything' }] },
]
