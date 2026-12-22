/** Meal ideas. Calories and protein are for the whole plate and are estimates. */
export interface MealIdea { id: string; name: string; how: string; kcal: number; protein: number; dairy?: boolean; words: string[]; cost: 'low' | 'medium' }
const m = (id: string, name: string, how: string, kcal: number, protein: number, cost: MealIdea['cost'], words: string[], dairy = false): MealIdea => ({ id, name, how, kcal, protein, cost, words, ...(dairy ? { dairy } : {}) })

/** Cheap and high in calories, for gaining. */
export const GAIN_MEALS: MealIdea[] = [
  m('oats', 'Big peanut butter oats', '1 cup dry oats cooked in whole milk, 2 tbsp peanut butter, 1 banana', 850, 32, 'low', ['oats', 'oatmeal', 'milk', 'peanut', 'banana', 'nuts'], true),
  m('egg-rice', 'Egg fried rice', '2 cups cooked rice, 3 eggs, frozen peas, 1 tbsp oil, soy sauce', 760, 28, 'low', ['egg', 'eggs', 'rice', 'peas', 'soy']),
  m('tuna-pasta', 'Tuna pasta', '2 cups cooked pasta, 1 can tuna, 1 tbsp olive oil, tomato sauce', 690, 42, 'low', ['tuna', 'fish', 'pasta', 'tomato']),
  m('beans-rice', 'Beans, rice and avocado', '1½ cups cooked rice, 1 cup black beans, ½ avocado, salsa', 690, 22, 'low', ['beans', 'rice', 'avocado']),
  m('chicken-thigh', 'Chicken thighs and potatoes', '2 roasted thighs with skin, 2 potatoes, 1 tbsp oil', 870, 50, 'low', ['chicken', 'potato', 'potatoes']),
  m('chili', 'Beef and bean chili', '5 oz ground beef, 1 cup kidney beans, tomatoes, 1 cup rice', 800, 48, 'medium', ['beef', 'beans', 'tomato', 'rice']),
  m('burrito', 'Egg and cheese burritos', '2 tortillas, 3 eggs, cheese, beans', 830, 42, 'low', ['egg', 'eggs', 'cheese', 'beans'], true),
  m('pb-sandwich', 'Two peanut butter and banana sandwiches', '4 slices bread, 4 tbsp peanut butter, 1 banana', 800, 27, 'low', ['peanut', 'banana', 'bread', 'nuts']),
  m('lentil', 'Lentil curry with rice', '1½ cups cooked lentils, coconut milk, 1½ cups rice', 820, 32, 'low', ['lentils', 'coconut', 'rice']),
  m('mince-pasta', 'Pasta with meat sauce', '2 cups cooked pasta, 5 oz ground turkey, tomato sauce, 1 tbsp oil', 780, 45, 'medium', ['turkey', 'pasta', 'tomato']),
]
/** Filling and high in protein, for losing fat. */
export const LEAN_MEALS: MealIdea[] = [
  m('yogurt-bowl', 'Greek yogurt bowl', '1½ cups nonfat Greek yogurt, berries, 2 tbsp oats', 300, 38, 'low', ['yogurt', 'berries', 'oats'], true),
  m('omelette', 'Veggie omelette and toast', '3 eggs, spinach, peppers, 1 slice bread', 360, 24, 'low', ['egg', 'eggs', 'spinach', 'bread']),
  m('chicken-bowl', 'Chicken, rice and greens', '6 oz chicken breast, ¾ cup rice, 2 cups vegetables', 470, 58, 'medium', ['chicken', 'rice', 'vegetables']),
  m('tuna-potato', 'Tuna baked potato', '1 can tuna, 1 large potato, salad', 420, 38, 'low', ['tuna', 'fish', 'potato']),
  m('turkey-chili', 'Turkey and bean chili', '5 oz lean turkey, 1 cup beans, tomatoes', 460, 50, 'medium', ['turkey', 'beans', 'tomato']),
  m('tofu-stirfry', 'Tofu stir-fry', '7 oz firm tofu, mixed vegetables, ½ cup rice', 430, 30, 'low', ['tofu', 'soy', 'vegetables', 'rice']),
  m('lentil-soup', 'Thick lentil soup', '1½ cups cooked lentils, carrots, tomatoes', 400, 28, 'low', ['lentils', 'carrots', 'tomato']),
]
export const SMALL_APPETITE_TIPS = [
  'Drink some of your calories. A shake fills you up less than the same food on a plate.',
  'Eat 5 or 6 small meals instead of 3 big ones.',
  'Add oil, nut butter, avocado or honey to food you already eat.',
  'Drink water between meals, not right before them.',
  'Have your shake after training or before bed, not just before a meal.',
]
