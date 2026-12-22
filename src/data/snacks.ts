/** Snack ideas by what they are for. The names are from our food list (src/data/foods.ts). Add one by its exact name. */
export type SnackKind = 'protein' | 'energy' | 'light'
export const SNACKS: Record<SnackKind, string[]> = {
  // a lot of protein, little work
  protein: ['Greek yogurt, plain nonfat', 'Cottage cheese', 'Egg', 'Tuna, canned in water', 'Edamame', 'Turkey breast', 'String cheese', 'Chicken breast', 'Tofu, firm'],
  // a lot of energy in a small amount
  energy: ['Peanut butter', 'Banana', 'Trail mix', 'Almonds', 'Avocado', 'Granola', 'Sunflower seeds', 'Raisins', 'Cheddar cheese', 'Hummus'],
  // fills the stomach for few calories. Adults only
  light: ['Strawberries', 'Cucumber', 'Carrots', 'Popcorn, air-popped', 'Apple', 'Bell pepper', 'Blueberries', 'Tomato', 'Orange'],
}
