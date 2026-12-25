/** Library meals that make a breakfast. The library itself has no breakfast, lunch or dinner, so the meal plan looks here. */
export const BREAKFAST = new Set([
  'r009', 'r013', 'r017', 'r021', 'r025', 'r029', 'r030', 'r031', 'r032', 'r033', 'r051', 'r052', 'r053', 'r077', 'r078', 'r079', 'r095', 'r096', 'r097', 'r111', 'r112',
  'r125', 'r135', 'r143', 'r151', 'r152', 'r163', 'r164', 'r165', 'r178', 'r179', 'r190', 'r198', 'x025', 'x028', 'x029', 'x037', 'x045', 'x061', 'x068', 'x072',
  // small enough for a snack, and just as good in the morning
  'r016', 'r020', 'r024', 'r048', 'r110', 'x001', 'x006', 'x010', 'x013',
])
/** Breakfasts that are a good lunch or dinner too. */
export const ANY_TIME = new Set(['r031', 'r033', 'r097', 'r111', 'r125', 'r135', 'r152', 'r164', 'r165', 'r178', 'x025', 'x045', 'x061', 'x072'])
