import type { Units } from './types'

const LB = 2.2046226218
const round1 = (n: number) => Math.round(n * 10) / 10

export const kgToLb = (kg: number) => kg * LB
export const lbToKg = (lb: number) => lb / LB
export const cmToIn = (cm: number) => cm / 2.54
export const inToCm = (i: number) => i * 2.54

export const weightUnit = (u: Units) => (u === 'metric' ? 'kg' : 'lb')
export const heightUnit = (u: Units) => (u === 'metric' ? 'cm' : 'in')

/** kg -> number in the user's unit, rounded to 1 decimal */
export const showWeight = (kg: number, u: Units) => round1(u === 'metric' ? kg : kgToLb(kg))
export const showHeight = (cm: number, u: Units) => round1(u === 'metric' ? cm : cmToIn(cm))
export const readWeight = (v: number, u: Units) => (u === 'metric' ? v : lbToKg(v))
export const readHeight = (v: number, u: Units) => (u === 'metric' ? v : inToCm(v))
export const fmtWeight = (kg: number, u: Units) => `${showWeight(kg, u)} ${weightUnit(u)}`
/** An estimated max: whole numbers, because it is an estimate. */
export const fmtMax = (kg: number, u: Units) => `${Math.round(u === 'metric' ? kg : kgToLb(kg))} ${weightUnit(u)}`

// ---- height in feet and inches -------------------------------------------
export function cmToFtIn(cm: number): { ft: number; inches: number } {
  const total = Math.round(cmToIn(cm))
  return { ft: Math.floor(total / 12), inches: total % 12 }
}
export const ftInToCm = (ft: number, inches: number) => Math.round((ft * 12 + inches) * 2.54 * 10) / 10

/** 175 cm -> "175 cm", or 5′ 9″ in US units. */
export function fmtHeight(cm: number, u: Units): string {
  if (u === 'metric') return `${Math.round(cm)} cm`
  const { ft, inches } = cmToFtIn(cm)
  return `${ft}′ ${inches}″`
}

// ---- food and shake amounts ----------------------------------------------
const ML_PER_FLOZ = 29.5735295625
const G_PER_OZ = 28.349523125
const trim = (n: number) => String(Math.round(n * 10) / 10)

export type AmountUnit = 'ml' | 'g' | 'tbsp' | 'tsp' | 'scoop' | 'piece'

/** ml and g convert to fl oz and oz in US units. Spoons, scoops and pieces never change. */
export function fmtAmount(value: number, unit: AmountUnit, u: Units): string {
  switch (unit) {
    case 'ml': return u === 'metric' ? `${Math.round(value)} ml` : `${trim(value / ML_PER_FLOZ)} fl oz`
    case 'g': return u === 'metric' ? `${Math.round(value)} g` : `${trim(value / G_PER_OZ)} oz`
    case 'scoop': return `${trim(value)} ${value === 1 ? 'scoop' : 'scoops'}`
    case 'piece': return `${trim(value)}`
    default: return `${trim(value)} ${unit}`
  }
}

/** Plate sizes keep their second decimal: 1.25 kg stays 1.25, not 1.3. */
export const showPlate = (kg: number, u: Units): number => Math.round((u === 'metric' ? kg : kgToLb(kg)) * 100) / 100
