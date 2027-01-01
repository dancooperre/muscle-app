/** Library meals that make a breakfast. The library itself has no breakfast, lunch or dinner, so the meal plan looks here. */
export const BREAKFAST = new Set([
  'r009', 'r013', 'r017', 'r021', 'r025', 'r029', 'r030', 'r031', 'r032', 'r033', 'r051', 'r052', 'r053', 'r077', 'r078', 'r079', 'r095', 'r096', 'r097', 'r111', 'r112',
  'r125', 'r135', 'r143', 'r151', 'r152', 'r163', 'r164', 'r165', 'r178', 'r179', 'r190', 'r198', 'x025', 'x028', 'x029', 'x037', 'x045', 'x061', 'x068', 'x072', 'x080', 'x081', 'x082', 'x083',
  // small enough for a snack, and just as good in the morning
  'r016', 'r020', 'r024', 'r048', 'r110', 'x001', 'x006', 'x010', 'x013',
])
/** Breakfasts that are a good lunch or dinner too. */
export const ANY_TIME = new Set(['r031', 'r033', 'r097', 'r111', 'r125', 'r135', 'r152', 'r164', 'r165', 'r178', 'x025', 'x045', 'x061', 'x072', 'x080'])

/** Good for lunch only: cold, quick or packed in a box. Everything else that is a main meal is a dinner too. */
export const LUNCH_ONLY = new Set(['r010', 'r014', 'r026', 'r034', 'r035', 'r036', 'r099', 'r137', 'r154', 'r166', 'x035', 'x048', 'x084', 'x086', 'x088', 'x089', 'x091', 'x094', 'x095', 'x098', 'x099'])
/** Dinners that are just as good for lunch: bowls, wraps, salads and soups. */
export const LUNCH_TOO = new Set([
  'r018', 'r022', 'r037', 'r038', 'r044', 'r047', 'r054', 'r055', 'r056', 'r057', 'r058', 'r064', 'r066', 'r070', 'r080', 'r083', 'r084', 'r098', 'r100', 'r102', 'r107', 'r113', 'r114', 'r115', 'r116', 'r126', 'r127', 'r128', 'r136', 'r138',
  'r142', 'r144', 'r145', 'r146', 'r155', 'r156', 'r160', 'r167', 'r168', 'r169', 'r181', 'x020', 'x022', 'x023', 'x027', 'x031', 'x032', 'x033', 'x034', 'x036', 'x041', 'x044', 'x046', 'x047', 'x065', 'x069', 'x070',
  'x085', 'x087', 'x090', 'x093', 'x096', 'x097',
])
/** Snacks that go well next to a meal. The side dishes of our own have `side` in the library. */
export const SIDE_TOO = new Set(['r049', 'r109', 'r134', 'r150', 'x002', 'x007', 'x008', 'x015'])

/**
 * What it takes to make a meal (Dan, December 27, 2026: "microwave and ready-made meals" for people who can not cook).
 * Not on one of these lists means a stove or an oven. Read the steps before you add one.
 */
export const NO_HEAT = new Set([
  'r020', 'r024', 'r026', 'r032', 'r048', 'r093', 'r110', 'r176', 'x001', 'x003', 'x004', 'x005', 'x006', 'x007', 'x012', 'x013', 'x017', 'x028', 'x035', 'x052', 'x055', 'x059', 'x076', 'x078',
  'x083', 'x084', 'x086', 'x091', 'x094', 'x095', 'x098', 'x099',
])
export const MICROWAVE = new Set(['r134', 'x015', 'x047', 'x050', 'x056', 'x057', 'x074', 'x080', 'x081', 'x082', 'x085', 'x087', 'x088', 'x089', 'x090', 'x092', 'x093', 'x096', 'x097'])
/**
 * Pre-made (Dan, December 29, 2026: "not easy because easy implies cooking"): the food comes ready from the store or
 * out of a pack. They open it, put it together, and at most warm it up. Raw food that still has to cook is never here.
 */
export const PREMADE = new Set([
  'r020', 'r024', 'r048', 'r110', 'x012', 'x013', 'x078', 'x083', 'x084', 'x085', 'x086', 'x088', 'x089', 'x090', 'x091', 'x092', 'x093', 'x094', 'x095', 'x098', 'x099',
])
