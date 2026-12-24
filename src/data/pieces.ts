/**
 * What one piece of a snack or a dessert is, and how many are in one serving (Dan, December 24, 2026: "a full brownie, a
 * half brownie"). The counts come from the recipe itself, for example 12 cookies for 6 servings. A new snack or dessert
 * in the library needs a line here, and a test checks that.
 */
export const PIECES: Record<string, [one: string, inServing: number]> = {
  // desserts
  d001: ['cheesecake cup', 1], d002: ['bowl', 1], d003: ['bowl', 1], d004: ['bowl', 1], d005: ['big piece', 1], d006: ['brownie', 1], d007: ['custard cup', 1],
  d008: ['peach half', 2], d009: ['cookie', 2], d010: ['jar', 1], d011: ['custard cup', 1], d012: ['slice', 1], d013: ['slice', 1], d014: ['ice pop', 2], d015: ['bowl', 1],
  d016: ['mug cake', 1], d017: ['square', 1], d018: ['bowl', 1], d019: ['slice', 1], d020: ['bowl', 1], d021: ['peanut butter cup', 2], d022: ['bowl', 1], d023: ['bowl', 1],
  d024: ['square', 1], d025: ['bowl', 1], d026: ['ice pop', 1], d030: ['bowl', 1], d031: ['baked apple', 1], d032: ['dough bite', 3], d033: ['bowl', 1], d034: ['cup', 1],
  d035: ['square', 1], d036: ['bowl', 1], d037: ['bowl', 1], d038: ['square', 1], d039: ['cup', 1], d040: ['stuffed date', 2], d041: ['stack', 1], d042: ['pineapple ring', 3], d043: ['pear half', 2],
  // snacks
  r012: ['box', 1], r016: ['glass', 1], r020: ['parfait', 1], r024: ['bowl', 1], r028: ['bowl', 1], r048: ['parfait', 1], r049: ['bowl', 1], r050: ['protein bite', 3], r067: ['bowl', 1],
  r068: ['plate', 1], r076: ['bowl', 1], r093: ['bowl', 1], r094: ['plate', 1], r109: ['plate', 1], r110: ['bowl', 1], r123: ['plate', 1], r124: ['plate', 1], r134: ['bowl', 1], r150: ['egg', 3],
  r162: ['plate', 1], r176: ['pepper quarter', 4], r177: ['bowl', 1], r189: ['yogurt cup', 1], r197: ['plate', 1],
  x001: ['rice cake', 3], x002: ['bowl', 1], x003: ['bowl', 1], x004: ['small bowl', 1], x005: ['plate', 1], x006: ['chia cup', 1], x007: ['bowl', 1], x008: ['bowl', 1], x009: ['energy bite', 3],
  x010: ['slice', 2], x011: ['plate', 1], x012: ['box', 1], x013: ['bowl', 1], x014: ['bowl', 1], x015: ['sweet potato', 1], x016: ['bowl', 1], x017: ['rice cake', 3],
}
/** Foods whose portion has a word people would not use for it. */
export const CALLED: Record<string, string> = { Brownie: 'brownie', 'Peanut butter crackers': 'pack' }
