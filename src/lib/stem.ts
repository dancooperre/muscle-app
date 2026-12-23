/** "berries" and "berry", "seeds" and "seed" as the same word. */
export const stemOf = (w: string): string => (w.length > 3 ? w.replace(/(?:ies|y)$/, 'i').replace(/(?:oes|es|s)$/, '') : w)
