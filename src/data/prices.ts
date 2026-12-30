/**
 * What food costs in the US, in dollars for 100 g that you can eat (peel, core and bone already counted). Always called
 * an estimate in the app. The key is the ingredient name in small letters, without what comes after a comma.
 * Everything in the library needs a price here: prices.test.ts fails without one.
 */
/** Bureau of Labor Statistics, average prices in US cities, November 2026. https://www.bls.gov/regions/mid-atlantic/data/averageretailfoodandenergyprices_usandsouth_table.htm */
export const BLS: Record<string, number> = {
  '2% milk': 0.107, '90% lean ground beef': 1.834, 'all-purpose flour': 0.116, 'bananas': 0.222, 'beef chuck stew meat': 1.937, 'boneless pork shoulder': 0.81,
  'boneless skinless chicken breast': 0.886, 'dry pasta': 0.308, 'large eggs': 0.384, 'lemons': 0.471, 'long-grain white rice (dry)': 0.246,
  'romaine hearts': 0.973, 'russet potatoes': 0.211, 'shredded cheddar': 1.275, 'strawberries': 1.103, 'tomatoes': 0.613, 'top sirloin steak': 3.072, 'whole-wheat bread': 0.582,
  'yellow potatoes': 0.211,
}
/** USDA Economic Research Service, Fruit and Vegetable Prices, 2023 prices, updated December 2025. https://www.ers.usda.gov/data-products/fruit-and-vegetable-prices */
export const USDA: Record<string, number> = {
  'apples': 0.456, 'avocados': 0.673, 'baby spinach': 0.992, 'bell peppers': 0.43, 'blueberries': 1.191, 'broccoli florets (frozen)': 0.567, 'canned black beans (drained)': 0.444,
  'canned black-eyed peas (drained)': 0.482, 'canned cannellini beans (drained)': 0.397, 'canned crushed tomatoes': 0.267, 'canned diced tomatoes': 0.267,
  'canned kidney beans (drained)': 0.407, 'canned pineapple in juice': 0.38, 'canned pinto beans (drained)': 0.41, 'canned pumpkin': 0.459, 'carrots': 0.25, 'celery': 0.402,
  'cherry tomatoes': 1.008, 'chopped kale': 0.787, 'cucumber': 0.248, 'dry lentils (brown or green)': 0.432, 'frozen blueberries': 0.926, 'frozen cauliflower florets': 0.6,
  'frozen chopped collard greens': 0.6, 'frozen chopped spinach': 0.545, 'frozen corn': 0.403, 'frozen cut okra': 0.584, 'frozen green beans': 0.478,
  'frozen mixed berries': 0.981, 'frozen mixed vegetables': 0.423, 'frozen peas': 0.483, 'frozen stir-fry vegetables': 0.522, 'frozen strawberries': 0.764,
  'kalamata olives': 1.321, 'oranges': 0.467, 'peaches': 0.564, 'pears': 0.47, 'pitted dates': 1.298, 'raisins': 0.954, 'red onion': 0.26, 'sliced mushrooms': 0.884,
  'sweet potatoes': 0.29, 'unsweetened applesauce': 0.266, 'yellow onions': 0.26, 'zucchini': 0.362,
}
/** No public price that we know of: our own estimate from store brands in large US stores, late 2026. */
export const OURS: Record<string, number> = {
  // ready to eat, or ready after a few minutes in the microwave
  'microwave white rice (pouch)': 0.75, 'microwave quinoa (pouch)': 1.3, 'canned pink salmon (drained)': 1.5, 'canned chili with beans': 0.6, 'canned vegetable lentil soup': 0.5, 'frozen lasagna with meat sauce': 0.8,
  'frozen bean and cheese burritos': 0.75, '6-inch turkey sub from the store': 2.8, 'whole-grain oat cereal': 1.2,
  'flank steak': 2.53, '10-inch flour tortillas': 0.53, '2% cottage cheese': 0.59, '8-inch flour tortillas': 0.55, '93% lean ground turkey': 1.21, 'adobo all-purpose seasoning': 4.98,
  'air-popped popcorn': 1, 'almond butter': 2.2, 'almond flour': 1.6, 'almonds': 1.32, 'avocado oil': 1.6, 'baby bok choy': 0.55, 'baking powder': 1.08, 'barbecue sauce': 0.45,
  'basil pesto': 2.05, 'basmati rice (dry)': 0.38, 'bay leaves': 4.98, 'berbere spice': 11.98, 'boneless skinless chicken thighs': 0.77, 'brewed coffee or cold brew': 0.35,
  'brown rice (dry)': 0.25, 'brown sugar': 0.27, 'buckwheat groats (kasha)': 0.9, 'bulgur (dry)': 0.66, 'butter': 1.1, 'cajun seasoning': 5.98, 'canned chickpeas (drained)': 0.4,
  'canned diced green chiles': 1.14, 'canned light tuna in water (drained)': 1.14, 'canned pumpkin puree': 0.42, 'canola oil': 0.35, 'casein protein powder': 4.5,
  'cayenne pepper': 3.98, 'chaat masala': 7.98, 'chia seeds': 1.47, 'chickpea flour (besan)': 0.77, 'chickpea or lentil pasta (dry)': 1.32, 'chili powder': 3.98,
  'chinese five-spice': 6.98, 'chipotle peppers in adobo': 0.9, 'cilantro': 1.58, 'cod fillets (frozen)': 1.54, 'coleslaw mix (shredded cabbage)': 0.5,
  'cooked chicken breast': 1.3, 'corn tortilla chips': 1, 'corn tortillas': 0.32, 'cornmeal or polenta (dry)': 0.37, 'cornstarch': 0.39, 'cream of rice': 0.8,
  'creatine monohydrate': 4, 'crumbled feta': 2.05, 'crushed red pepper': 3.98, 'curry powder': 5.98, 'dairy-free dark chocolate chips': 2.2, 'dark chocolate chips': 0.88,
  'dijon or yellow mustard': 0.44, 'dried dill': 4.98, 'dried oregano': 3.98, 'dried thyme': 3.98, 'dry red lentils': 0.5, 'egg noodles (dry)': 0.59, 'eggplant': 0.4,
  'evaporated milk': 0.4, 'extra-firm tofu': 0.58, 'fish sauce': 1.5, 'flat rice noodles (dry)': 0.63, 'fresh basil': 10.9, 'fresh ginger': 0.79, 'fresh mint': 10.9,
  'frozen dark sweet cherries': 1.17, 'frozen mango chunks': 0.73, 'frozen pitted cherries': 0.8, 'garam masala': 7.98, 'garlic': 1.47, 'garlic powder': 3.98,
  'gluten-free old-fashioned oats': 0.7, 'gochugaru (korean chili flakes)': 11.98, 'gochujang (korean chili paste)': 1.2, 'graham crackers': 1, 'grated parmesan': 2.81,
  'green onions': 0.89, 'ground allspice': 5.98, 'ground cardamom': 11.98, 'ground cinnamon': 3.98, 'ground coriander': 4.98, 'ground cumin': 4.98, 'ground flaxseed': 0.88,
  'ground ginger': 4.98, 'ground lamb': 1.98, 'ground turmeric': 4.98, 'halloumi': 2.64, 'harissa paste': 1.76, 'hemp hearts': 3.08, 'honey': 1.32, 'hot sauce': 1.12,
  'hummus': 1.23, 'italian seasoning': 3.98, 'jalapenos': 1.07, 'jasmine rice (dry)': 0.36, 'jerk seasoning': 6.98, 'kashmiri chili powder': 7.98, 'ketchup': 0.44, 'kimchi': 1.32,
  'light coconut milk': 0.5, 'light cream cheese': 1, 'light mayonnaise': 0.79, 'limes': 0.52, 'liquid egg whites': 0.61, 'low-fat cottage cheese': 0.55,
  'low-sodium chicken broth': 0.26, 'low-sodium soy sauce': 0.5, 'low-sodium tamari': 1.5, 'low-sodium vegetable broth': 0.26, 'low-sugar granola': 1.17, 'maple syrup': 1.38,
  'marinara sauce (no sugar added)': 0.37, 'mustard seeds': 5.98, 'naan': 0.97, 'natural peanut butter': 0.73, 'nonfat dry milk powder': 1.17, 'nutritional yeast': 4.22,
  'oat milk': 0.2, 'old-fashioned oats': 0.38, 'olive oil': 1.09, 'onion powder': 3.98, 'oyster sauce': 1.17, 'paneer': 1.76, 'panko breadcrumbs': 1.1, 'paprika': 3.98,
  'parsley': 1.65, 'part-skim ricotta': 0.82, 'pea protein powder': 3.09, 'pineapple rings': 0.5, 'plain nonfat greek yogurt': 0.58, 'plain soy yogurt': 0.66,
  'pomegranate arils': 2.66, 'pork tenderloin': 0.97, 'powdered peanut butter': 2.44, 'precooked chicken sausage': 1.47, 'precooked corn flour (masarepa)': 0.35,
  'pumpkin pie spice': 5.98, 'pumpkin seeds': 1.8, 'queso fresco (pasteurized)': 1.41, 'quinoa (dry)': 1.17, 'ras el hanout': 10.98, 'raw peeled shrimp (frozen)': 1.32,
  'red enchilada sauce': 0.63, 'red wine or apple cider vinegar': 0.42, 'rice cakes': 1.5, 'rice drink with added calcium': 0.18, 'rice vinegar': 0.7, 'ripe plantains': 0.38,
  'roasted peanuts': 0.77, 'roasted red peppers (jar)': 0.88, 'rotisserie or precooked chicken': 0.94, 'saffron threads': 15.98, 'salmon fillet': 2.2, 'salsa': 0.55, 'salt': 0.1,
  'sazon seasoning': 4.98, 'seafood seasoning': 7.98, 'sesame seeds': 2.49, 'shelled edamame (frozen)': 0.73, 'short-grain rice (dry)': 0.38,
  'shredded part-skim mozzarella': 1.32, 'silken tofu': 0.67, 'sliced almonds': 1.6, 'sliced deli turkey breast': 2.15, 'smoked paprika': 5.98, 'soba noodles (dry)': 1.32,
  'sriracha': 0.83, 'sumac': 9.98, 'sunflower seed butter': 1.5, 'sunflower seeds': 0.9, 'taco seasoning': 2.98, 'tahini': 1.54, 'tandoori masala': 6.98, 'tempeh': 1.32,
  'thai red curry paste': 3.09, 'tilapia fillets (frozen)': 0.99, 'toasted sesame oil': 2.7, 'tomato paste': 0.46, 'turkey bacon': 1.17, 'udon noodles (shelf-stable)': 0.5,
  'unsalted peanuts': 0.6, 'unsweetened cocoa powder': 1.54, 'unsweetened coconut flakes': 1.76, 'unsweetened soy milk': 0.18, 'vanilla (alcohol-free if halal)': 8.46,
  'vanilla extract': 8, 'walnuts': 1.98, 'whey protein powder': 3.31, 'white miso': 1.5, 'white whole-wheat flour': 0.2, 'whole-wheat couscous (dry)': 0.88,
  'whole-wheat english muffins': 0.67, 'whole-wheat hamburger buns': 0.55, 'whole-wheat pasta (dry)': 0.33, 'whole-wheat pita': 0.65, "za'atar": 8.98,
}

/** Shake ingredients by id, and the price above that goes with them. */
export const SHAKE_PRICE: Record<string, string> = {
  'whole-milk': '2% milk', 'semi-milk': '2% milk', 'soy-milk': 'unsweetened soy milk', 'oat-milk': 'oat milk', 'rice-milk': 'rice drink with added calcium', whey: 'whey protein powder', casein: 'casein protein powder',
  'pea-protein': 'pea protein powder', 'milk-powder': 'nonfat dry milk powder', 'silken-tofu': 'silken tofu', 'hemp-hearts': 'hemp hearts', 'greek-yogurt': 'plain nonfat greek yogurt', 'soy-yogurt': 'plain soy yogurt',
  oats: 'old-fashioned oats', 'rice-cereal': 'cream of rice', 'peanut-butter': 'natural peanut butter', 'almond-butter': 'almond butter', 'sunflower-butter': 'sunflower seed butter', 'olive-oil': 'olive oil', 'avocado-oil': 'avocado oil',
  honey: 'honey', 'maple-syrup': 'maple syrup', banana: 'bananas', mango: 'frozen mango chunks', berries: 'frozen mixed berries', spinach: 'baby spinach', kale: 'chopped kale', cocoa: 'unsweetened cocoa powder', creatine: 'creatine monohydrate',
}

/** USDA Thrifty Food Plan, June 2026: the lowest of its food plans, dollars a week. [up to this age, male, female] */
export const THRIFTY: [age: number, male: number, female: number][] = [[13, 59.7, 51.7], [19, 75.3, 60], [50, 73.5, 58.5], [70, 64.8, 54.5], [130, 61.8, 60.2]]
