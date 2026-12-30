/**
 * Everyday plates that are not one food in our list, built from foods that are. People can change every part after we look it up.
 * `parts`: grams of each food for one of them, under its exact name in foods.ts. To add a dish, add a line. A test checks the names.
 * Longer names go first, so "chicken caesar salad" is found before "caesar salad".
 */
export interface Dish { is: RegExp; parts: [name: string, grams: number][] }
const BREAD: [string, number] = ['White bread', 58]
export const DISHES: Dish[] = [
  { is: /(?:peanut butter (?:and|&|n) (?:jelly|jam)|pb ?(?:&|and|n)? ?j)(?: sandwich(?:es)?)?/, parts: [['Peanut butter', 32], ['Jam', 20], BREAD] },
  { is: /ham (?:and|&) cheese(?: sandwich(?:es)?| toastie)/, parts: [['Ham', 56], ['Cheddar cheese', 28], BREAD] },
  { is: /ham sandwich(?:es)?/, parts: [['Ham', 56], BREAD] },
  { is: /tuna sandwich(?:es)?/, parts: [['Tuna salad', 103], BREAD] },
  { is: /blts?(?: sandwich(?:es)?)?/, parts: [['Bacon', 24], ['Lettuce, romaine', 20], ['Tomato', 40], BREAD] },
  { is: /grilled cheese(?: sandwich(?:es)?)?/, parts: [['American cheese', 42], ['Butter', 14], BREAD] },
  { is: /slices? of toast|toasts/, parts: [['White bread', 29]] },
  { is: /toast(?! ?ie)/, parts: [BREAD] },
  { is: /chicken caesar salad/, parts: [['Chicken breast', 113], ['Lettuce, romaine', 94], ['Parmesan', 10], ['Caesar dressing', 30]] },
  { is: /caesar salad/, parts: [['Lettuce, romaine', 94], ['Parmesan', 10], ['Caesar dressing', 30]] },
  { is: /(?:grilled )?chicken salad/, parts: [['Chicken breast', 113], ['Lettuce, romaine', 94], ['Tomato', 60], ['Ranch dressing', 30]] },
  { is: /(?:side|green|garden|house|mixed) salad|salad(?=\s*(?:$|[,;+\n]| and | with ))/, parts: [['Lettuce, romaine', 94], ['Tomato', 60], ['Cucumber', 50], ['Ranch dressing', 30]] },
  { is: /chicken alfredo(?: pasta)?/, parts: [['Pasta', 210], ['Chicken breast', 113], ['Heavy cream', 60], ['Parmesan', 20], ['Butter', 14]] },
  { is: /(?:fettuc+ine|pasta) alfredo/, parts: [['Pasta', 210], ['Heavy cream', 60], ['Parmesan', 20], ['Butter', 14]] },
  { is: /(?:spaghetti|pasta)(?: with| and)? (?:meat ?sauce|bolognese)|bolognese/, parts: [['Pasta', 210], ['Pasta sauce', 130], ['Ground beef, 80% lean', 85]] },
  { is: /(?:chicken )?burrito bowls?/, parts: [['White rice', 158], ['Black beans', 86], ['Chicken breast', 113], ['Salsa', 64], ['Cheddar cheese', 28]] },
  { is: /(?:chicken )?stir[- ]fry/, parts: [['Chicken breast', 113], ['Mixed vegetables, frozen', 182], ['Soy sauce', 16], ['Olive oil', 14]] },
  { is: /(?:grilled )?chicken tacos?(?! salad)/, parts: [['Corn tortillas', 26], ['Chicken breast', 50]] },
  { is: /(?:fish|cod|tilapia) tacos?(?! salad)/, parts: [['Corn tortillas', 26], ['Tilapia', 50], ['Cabbage', 15]] },
  { is: /shrimp tacos?(?! salad)/, parts: [['Corn tortillas', 26], ['Shrimp', 50], ['Cabbage', 15]] },
  { is: /(?:pork|carnitas|pulled pork) tacos?(?! salad)/, parts: [['Corn tortillas', 26], ['Pulled pork', 50]] },
  { is: /(?:steak|carne asada) tacos?(?! salad)/, parts: [['Corn tortillas', 26], ['Steak, sirloin', 50]] },
  { is: /tacos?(?! salad)/, parts: [['Corn tortillas', 26], ['Ground beef, 80% lean', 45], ['Cheddar cheese', 10], ['Lettuce, iceberg', 15], ['Salsa', 15]] },
  { is: /pho/, parts: [['Rice noodles', 176], ['Steak, sirloin', 85], ['Chicken broth', 360]] },
  { is: /omelett?e?s?/, parts: [['Egg', 150], ['Cheddar cheese', 28], ['Butter', 5]] },
  { is: /(?:fruit )?smoothies?/, parts: [['Banana', 118], ['Frozen strawberries', 149], ['Whole milk', 244]] },
  { is: /big macs?/, parts: [['Double cheeseburger', 200]] },
]
