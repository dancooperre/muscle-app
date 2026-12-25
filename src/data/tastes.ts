/**
 * "Do you like most foods, or only some?" (Dan, December 21, 2026). People who only like some foods tick them here, and
 * the meal plan stays with those. `re` finds the food in an ingredient of a recipe. What no line finds (oil, salt, lemon)
 * is never asked. A new food is one line.
 */
export interface Taste { id: string; label: string; re: RegExp }
export interface TasteGroup { id: string; label: string; items: Taste[] }
export const TASTES: TasteGroup[] = [
  { id: 'meat', label: 'Meat and fish', items: [
    { id: 'chicken', label: 'Chicken', re: /\bchicken(?! (?:broth|sausage))/i },
    { id: 'turkey', label: 'Turkey', re: /\bturkey\b/i },
    { id: 'beef', label: 'Beef and steak', re: /\b(?:beef|steak|sirloin)\b/i },
    { id: 'pork', label: 'Pork', re: /\b(?:pork|bacon|ham)\b/i },
    { id: 'sausage', label: 'Sausage', re: /\bsausages?\b/i },
    { id: 'lamb', label: 'Lamb', re: /\blamb\b/i },
    { id: 'salmon', label: 'Salmon', re: /\bsalmon\b/i },
    { id: 'tuna', label: 'Tuna', re: /\btuna\b/i },
    { id: 'whitefish', label: 'White fish', re: /\b(?:cod|tilapia|white fish)\b/i },
    { id: 'shrimp', label: 'Shrimp', re: /\bshrimp\b/i }] },
  { id: 'protein', label: 'Eggs, dairy and beans', items: [
    { id: 'eggs', label: 'Eggs', re: /\beggs?\b(?! noodles)/i },
    { id: 'yogurt', label: 'Yogurt', re: /\byogurt\b/i },
    { id: 'cheese', label: 'Cheese', re: /\b(?:cheese|cheddar|mozzarella|feta|parmesan|ricotta|paneer|queso|halloumi)\b/i },
    { id: 'milk', label: 'Milk', re: /\bmilk\b(?! chocolate)(?<!coconut milk)/i },
    { id: 'beans', label: 'Beans', re: /\b(?:beans?|black-eyed peas)\b(?<!green beans?)/i },
    { id: 'lentils', label: 'Lentils and chickpeas', re: /\b(?:lentils?|chickpeas?|hummus|besan)\b/i },
    { id: 'tofu', label: 'Tofu and edamame', re: /\b(?:tofu|tempeh|edamame)\b/i },
    { id: 'nuts', label: 'Nuts and nut butter', re: /\b(?:peanuts?|almonds?|walnuts?|nuts?|sunflower seed butter|tahini)\b/i }] },
  { id: 'grains', label: 'Rice, bread and potatoes', items: [
    { id: 'rice', label: 'Rice', re: /\brice\b(?! (?:vinegar|noodles|drink|cakes))/i },
    { id: 'pasta', label: 'Pasta and noodles', re: /\b(?:pasta|spaghetti|noodles|orzo|lasagna|penne|macaroni)\b/i },
    { id: 'bread', label: 'Bread and wraps', re: /\b(?:bread|buns?|pita|naan|muffins?|tortillas?|wraps?|toast|rolls?)\b/i },
    { id: 'potato', label: 'Potatoes', re: /\b(?<!sweet )potato(?:es)?\b/i },
    { id: 'sweetpotato', label: 'Sweet potatoes', re: /\bsweet potato(?:es)?\b/i },
    { id: 'oats', label: 'Oats', re: /\b(?:oats|oatmeal|granola)\b/i },
    { id: 'grain', label: 'Quinoa and couscous', re: /\b(?:quinoa|couscous|bulgur|buckwheat)\b/i },
    { id: 'corn', label: 'Corn', re: /\b(?:corn|polenta|cornmeal|grits)\b(?! (?:tortillas?|starch|flour))/i }] },
  { id: 'veg', label: 'Vegetables', items: [
    { id: 'broccoli', label: 'Broccoli and cauliflower', re: /\b(?:broccoli|cauliflower)\b/i },
    { id: 'greens', label: 'Spinach and greens', re: /\b(?:spinach|kale|collard|bok choy)\b/i },
    { id: 'lettuce', label: 'Lettuce and cabbage', re: /\b(?:lettuce|romaine|cabbage|coleslaw)\b/i },
    { id: 'tomato', label: 'Tomatoes', re: /\b(?:tomato(?:es)?|salsa|marinara)\b(?! paste)/i },
    { id: 'peppers', label: 'Bell peppers', re: /\bbell peppers?\b/i },
    { id: 'onion', label: 'Onions', re: /\bonions?\b(?! powder)/i },
    { id: 'mushroom', label: 'Mushrooms', re: /\bmushrooms?\b/i },
    { id: 'carrot', label: 'Carrots', re: /\bcarrots?\b/i },
    { id: 'cucumber', label: 'Cucumber', re: /\bcucumbers?\b/i },
    { id: 'peas', label: 'Green beans and peas', re: /\b(?:green beans?|(?<!black-eyed )peas)\b/i },
    { id: 'squash', label: 'Zucchini and eggplant', re: /\b(?:zucchini|eggplant|okra)\b/i },
    { id: 'avocado', label: 'Avocado', re: /\bavocados?\b/i },
    { id: 'olives', label: 'Olives', re: /\bolives?\b(?! oil)/i }] },
  { id: 'fruit', label: 'Fruit', items: [
    { id: 'banana', label: 'Bananas', re: /\b(?:bananas?|plantains?)\b/i },
    { id: 'berries', label: 'Berries', re: /\b(?:\w*berries|cherries|pomegranate)\b/i },
    { id: 'apple', label: 'Apples and pears', re: /\b(?:apples?|pears?)\b(?! cider)/i },
    { id: 'tropical', label: 'Mango, pineapple and oranges', re: /\b(?:mango(?:es)?|pineapple|oranges?|peach(?:es)?)\b/i },
    { id: 'dried', label: 'Dates and raisins', re: /\b(?:dates|raisins)\b/i }] },
  { id: 'taste', label: 'Tastes', items: [
    { id: 'spicy', label: 'Spicy food', re: /\b(?:jalape\w+|cayenne|sriracha|gochu\w+|harissa|kimchi|curry paste|chipotle|hot sauce|crushed red pepper|berbere|jerk)\b/i },
    { id: 'coconut', label: 'Coconut', re: /\bcoconut\b/i }] },
]
export const ALL_TASTES = TASTES.flatMap((g) => g.items)
