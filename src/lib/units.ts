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
