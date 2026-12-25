import type { GearId } from './gear'

/**
 * What to look for when someone wants to buy equipment (Dan, December 21, 2026): the kind that works best for most people,
 * cheaper kinds that hold up, and what to leave in the store, with the reason. Kinds, never brands, and no shop links.
 * {lb:600} and {in:17} become the units of the person (inUnits in src/lib/buying.ts).
 * Every entry names its sources (BUY_SOURCES, also on Credits).
 */
export interface BuyGuide {
  /** 1 costs little, 3 costs a lot. Only to compare, a price is never promised. */
  cost: 1 | 2 | 3
  look: string[]
  best: string
  cheaper: string
  avoid: string
  avoidWhy: string
  sources: BuySource[]
}
export const BUY_SOURCES = {
  bowflex: { name: 'US Consumer Product Safety Commission: 3.8 million adjustable dumbbells recalled, 2025', url: 'https://www.cpsc.gov/Recalls/2025/Johnson-Health-Tech-Trading-Recalls-BowFlex-Adjustable-Dumbbells-Due-to-Impact-Hazard-Including-3-7-Million-Sold-by-Nautilus-Inc' },
  cpscDb: { name: 'US Consumer Product Safety Commission: 55 lb adjustable dumbbells recalled, 2026', url: 'https://www.cpsc.gov/Recalls/2026/Amazon-Recalls-Amazon-Basics-55-Lbs-Adjustable-Dumbbells-Due-to-Impact-Hazard' },
  cpscBands: { name: 'US Consumer Product Safety Commission: resistance bands recalled, 2026', url: 'https://cpsc.gov/Recalls/2026/Resistance-Bands-Recalled-Due-to-Serious-Injury-from-Impact-Hazard-Imported-by-HomeProGym' },
  repDb: { name: 'REP Fitness: adjustable dumbbells', url: 'https://repfitness.com/blogs/guides/what-makes-the-best-adjustable-dumbbell' },
  bar: { name: 'Garage Gym Reviews: barbells', url: 'https://www.garagegymreviews.com/barbell-buying-guide' },
  aom: { name: 'The Art of Manliness: how to choose a barbell', url: 'https://www.artofmanliness.com/health-fitness/fitness/how-to-choose-a-barbell/' },
  plates: { name: 'Garage Gym Reviews: bumper or iron plates', url: 'https://www.garagegymreviews.com/bumper-plates-vs-iron' },
  bench: { name: 'Titan Fitness: weight benches', url: 'https://titan.fitness/blogs/equipment-guides/how-to-choose-an-adjustable-weight-bench-a-home-gym-buying-guide' },
  rack: { name: 'Garage Gym Reviews: squat stand or power rack', url: 'https://www.garagegymreviews.com/squat-stand-vs-power-rack' },
  pullup: { name: 'DMoose: doorway pull-up bars', url: 'https://www.dmoose.com/blogs/workout-equipment/are-doorway-pull-up-bars-safe' },
  bands: { name: 'OutdoorGearLab: resistance bands, tested', url: 'https://www.outdoorgearlab.com/topics/fitness/best-exercise-resistance-bands' },
  kettle: { name: 'Coach: kettlebells', url: 'https://www.coachweb.com/gear/6294/a-buyer-s-guide-to-the-best-kettlebells' },
  trap: { name: 'BarBend: trap bars, tested', url: 'https://barbend.com/best-trap-bars/' },
  ez: { name: 'Sports Illustrated: EZ curl bar or straight bar', url: 'https://www.si.com/showcase/fitness/ez-curl-bar-vs-straight-bar' },
  mine: { name: 'Fitness Volt: landmines', url: 'https://fitnessvolt.com/best-landmine-attachments/' },
  dip: { name: 'Bullbar: dip bars', url: 'https://bullbarfit.com/en-eu/blogs/updates/choosing-the-best-dip-bars-for-your-home-gym-the-stability-first-approach-that-actually-builds-strength' },
  box: { name: 'BodySpec: plyo boxes', url: 'https://www.bodyspec.com/blog/post/plyo_box_guide_how_to_choose_use_build_one' },
  abs: { name: 'Live Science: ab rollers, tested', url: 'https://www.livescience.com/best-ab-rollers' },
  rope: { name: 'DICK\u2019S Sporting Goods: jump ropes', url: 'https://www.dickssportinggoods.com/protips/sports-and-activities/exercise-and-fitness/how-to-choose-a-jump-rope' },
  vest: { name: 'Which?: weighted vests', url: 'https://www.which.co.uk/reviews/exercise-equipment/article/best-weighted-vest-a-buying-guide-aIEM47D5jOf5' },
  row: { name: 'Which?: rowing machines', url: 'https://www.which.co.uk/reviews/exercise-equipment/article/exercise-equipment-buying-guide/rowing-machine-buying-guide-aRAdc2D8mlOs' },
  bike: { name: 'Consumer Reports: exercise bikes', url: 'https://www.consumerreports.org/health/exercise-bikes/buying-guide/' },
  mill: { name: 'Consumer Reports: treadmills', url: 'https://www.consumerreports.org/health/treadmills/buying-guide/' },
  used: { name: 'Garage Gym Reviews: used equipment', url: 'https://www.garagegymreviews.com/what-to-look-for-in-used-cardio-equipment' },
  cable: { name: 'REP Fitness: cable machines', url: 'https://repfitness.com/blogs/guides/how-do-i-choose-a-cable-machine' },
} as const satisfies Record<string, { name: string; url: string }>
export type BuySource = keyof typeof BUY_SOURCES

/** Things people buy for home, the most useful ones first. */
export const BUYING: Partial<Record<GearId, BuyGuide>> = {
  dumbbells: { cost: 2, look: ['A lock that clicks shut on every plate', 'Small steps in weight, {lb:5} or less', 'Enough weight to grow into'],
    best: 'Adjustable dumbbells with a solid metal lock. One pair replaces a whole rack.',
    cheaper: 'A short bar with small iron plates and screw-on collars. It is slower to change, but there is little that can break. Used fixed dumbbells are good too: check for cracks.',
    avoid: 'Quick-change dumbbells that were recalled, also used ones',
    avoidWhy: 'Plates can fall off the handle. One recall in 2025 covered 3.8 million of them, with 111 injuries. Look the model up on cpsc.gov before you buy.', sources: ['bowflex', 'cpscDb', 'repDb', 'used'] },
  bands: { cost: 1, look: ['Several bands from light to heavy', 'A strong door anchor', 'Bands you can see all of, so you spot wear'],
    best: 'A set of long loop bands with a door anchor.',
    cheaper: 'A set of tube bands with handles. In tests, sets of about $25 held up well.',
    avoid: 'Old bands, or bands with small tears',
    avoidWhy: 'They can snap or come loose from the handle and hit you. Check them before each workout, and keep them out of sun and heat.', sources: ['bands', 'cpscBands'] },
  'adj-bench': { cost: 2, look: ['Rated for you plus the weight, with room to spare', 'A wide base that does not wobble', 'A small gap between seat and back, and a seat that tilts'],
    best: 'An adjustable bench that does not fold, on wide steel legs, rated for {lb:600} or more.',
    cheaper: 'A plain flat bench. Nothing moves, so even a simple one is steady.',
    avoid: 'Benches that only name one number for the weight',
    avoidWhy: 'The limit is often much lower when the back is up. Check both, and count your own body weight.', sources: ['bench'] },
  'flat-bench': { cost: 1, look: ['Rated for you plus the weight, with room to spare', 'About {in:17} high, so your feet stay flat', 'A firm pad that does not slip'],
    best: 'A one-piece flat bench with a wide base.', cheaper: 'A used one. Sit on it and rock it: it should not move.',
    avoid: 'Narrow or folding benches for heavy pressing', avoidWhy: 'They wobble more, and that is the last thing you want with a weight above you.', sources: ['bench'] },
  barbell: { cost: 3, look: ['Sleeves of {in:2}, so all common plates fit', 'Tensile strength of 190,000 PSI or more', 'A warranty of at least a year'],
    best: 'One good all-round bar of {lb:45} with sleeves that spin, and rubber bumper plates.',
    cheaper: 'The same kind of bar with iron plates. Iron costs less, but do not drop it, and put a mat under it.',
    avoid: 'Bars held together with a bolt at the end, or with no strength on the label',
    avoidWhy: 'Cheap bars bend after a missed lift, and the ends can come off.', sources: ['bar', 'aom', 'plates'] },
  rack: { cost: 3, look: ['Safety bars on the inside', 'It fits under your ceiling, with room for the bar', 'It can be bolted to the floor'],
    best: 'A power rack with four posts and safety bars. It catches the bar when you train alone.',
    cheaper: 'A squat stand with safety arms. It takes less room and costs less.',
    avoid: 'A stand without safety arms, if you train alone', avoidWhy: 'Nothing catches the bar when you can not finish a rep.', sources: ['rack'] },
  'safety-bars': { cost: 1, look: ['Made for your own rack', 'They lock in place'],
    best: 'The safety bars or straps from the maker of your rack.', cheaper: 'None. This is the part that catches the weight.',
    avoid: 'Bars from another brand that almost fit', avoidWhy: 'A pin that is a little too small can jump out when the weight lands on it.', sources: ['rack'] },
  pullup: { cost: 1, look: ['Rated well above your weight', 'It fits the width and the trim of your door', 'Solid steel, no plastic parts that hold weight'],
    best: 'A bar that is screwed to a wall or beam, or one that is part of a rack.',
    cheaper: 'A bar that hooks over the door frame. Measure first, and pull on it before every use.',
    avoid: 'A thin or hollow door frame, and swinging on the bar', avoidWhy: 'The bar or the frame can give way while you hang from it.', sources: ['pullup'] },
  kettlebells: { cost: 1, look: ['One piece of cast iron', 'A smooth handle with no sharp seam', 'Room for both hands'],
    best: 'One cast iron kettlebell. Many coaches start men with {lb:35} and women with {lb:18}. Go lighter if you are new.',
    cheaper: 'A used cast iron one. There is nothing in it that wears out.',
    avoid: 'Plastic ones with a bulky handle', avoidWhy: 'The handle sits badly in your hand, and you soon need a heavier one.', sources: ['kettle', 'used'] },
  'dip-bars': { cost: 1, look: ['A wide base that does not tip when you lean forward', 'Thick steel and feet that do not slip', 'High enough to go all the way down'],
    best: 'A heavy dip station, or dip handles for your rack.', cheaper: 'Two low separate bars. Good for leg-assisted dips and rows.',
    avoid: 'Light, narrow towers', avoidWhy: 'They rock when you lean forward.', sources: ['dip'] },
  'ab-wheel': { cost: 1, look: ['A wide wheel, or two next to each other', 'Handles that do not turn in your hand', 'A pad for your knees'],
    best: 'A wide wheel. It stays straight, which makes learning easier.', cheaper: 'Any simple wide wheel. There is little that can break.',
    avoid: 'One thin wheel, when you are new', avoidWhy: 'It tips to the side.', sources: ['abs'] },
  rope: { cost: 1, look: ['A length you can change', 'Handles that spin', 'The rope reaches your armpits when you stand on the middle'],
    best: 'A plain plastic (PVC) rope with a length you can change.', cheaper: 'That is the cheap one. A beaded rope lasts longer outside.',
    avoid: 'Thin speed ropes on concrete', avoidWhy: 'Rough ground wears them out.', sources: ['rope'] },
  box: { cost: 1, look: ['It does not tip or slide', 'A top that is not slippery', 'About {in:12-16} high to start'],
    best: 'A wooden box with bracing inside and round edges. It stands very steady for step-ups.',
    cheaper: 'A step with risers, or a box you build from 3/4 inch plywood.',
    avoid: 'A chair or a couch', avoidWhy: 'They slide or tip when you step on the edge.', sources: ['box'] },
  'ez-bar': { cost: 1, look: ['Sleeves the same size as your plates', 'A grip that feels good on your wrists'],
    best: 'An EZ bar with 2-inch sleeves. It is easier on your wrists than a straight bar.', cheaper: 'You may not need one: curls with a barbell or dumbbells work just as well.',
    avoid: 'A bar with 1-inch ends when your plates have 2-inch holes', avoidWhy: 'The plates do not fit it.', sources: ['ez'] },
  'trap-bar': { cost: 2, look: ['High and low handles', 'Long sleeves for your plates', 'Rated far above what you lift'],
    best: 'An open trap bar. You step in and out easily, and can use it for lunges and carries too.', cheaper: 'A simple closed one. For deadlifts and shrugs it does the same job.',
    avoid: 'Short sleeves with thick bumper plates', avoidWhy: 'They are full before the bar is heavy.', sources: ['trap'] },
  landmine: { cost: 1, look: ['It fits the 2-inch end of your bar', 'It turns freely', 'A base that protects your floor'],
    best: 'A landmine that fits on your rack or under a stack of plates.', cheaper: 'A small base without a handle. You can hold the end of the bar.',
    avoid: 'The bar in a bare corner of the room', avoidWhy: 'It damages the wall, the floor and the bar.', sources: ['mine'] },
  vest: { cost: 1, look: ['It sits tight and does not bounce', 'You can take weight out', 'Strong seams and buckles'],
    best: 'A snug vest with small weights you can add one by one, so you can start light.', cheaper: 'A light vest with a fixed weight. It costs less, but it can not grow with you.',
    avoid: 'Ankle and wrist weights, or a loose backpack, for running', avoidWhy: 'They change how you run and pull on your joints.', sources: ['vest'] },
  bike: { cost: 3, look: ['It holds your weight', 'Seat and handlebars that move in small steps', 'A screen that shows the resistance as a number'],
    best: 'A plain bike without a subscription. You can still use any app you like.', cheaper: 'A good used one. Ride it first, and check the pedals.',
    avoid: 'A bike that only works with a paid subscription, if you do not want one', avoidWhy: 'Those often cost over $1,400, and then you pay every month.', sources: ['bike', 'used'] },
  rower: { cost: 3, look: ['A rail that is long enough for your legs', 'It holds your weight', 'You can fold it or stand it up'],
    best: 'A rower with air resistance. The harder you pull, the harder it gets.', cheaper: 'A magnetic one. It is quieter and costs less, but it does not get harder when you pull harder.',
    avoid: 'Very cheap ones that nobody has reviewed', avoidWhy: 'They are often badly built and noisy.', sources: ['row', 'used'] },
  treadmill: { cost: 3, look: ['A belt long enough to run on', 'A safety key you clip to your clothes', 'A long warranty on frame and motor'],
    best: 'A treadmill that does not fold. It is sturdier, and the belt is often longer.', cheaper: 'A good used one: ask for its miles and try it. To only walk, a simple model is enough.',
    avoid: 'Very cheap walking pads', avoidWhy: 'Testers found that many are badly built and have safety problems.', sources: ['mill', 'used'] },
  cables: { cost: 3, look: ['Two pulleys that move up and down', 'What the weight really feels like: on a 2 to 1 machine, {lb:20} feels like {lb:10}', 'Room for it, also in height'],
    best: 'A cable machine with two sides and its own weights.', cheaper: 'A pulley for your rack that uses your own plates. Or start with bands and a door anchor: they train the same moves for very little money.',
    avoid: 'One that only fits another brand of rack', avoidWhy: 'Many of them are made for one rack. Check it before you order.', sources: ['cable'] },
}
export const BUYABLE = Object.keys(BUYING) as GearId[]

/** Big machines belong in a gym. This is what does the same job at home, the best one first. */
export const AT_HOME: Partial<Record<GearId, GearId[]>> = {
  'leg-press': ['dumbbells', 'rack'], 'hack-squat': ['dumbbells', 'rack'], 'leg-curl': ['dumbbells', 'bands'], 'leg-extension': ['dumbbells'], 'calf-machine': ['dumbbells'], 'back-extension': ['dumbbells', 'barbell'],
  'chest-press': ['dumbbells', 'bands'], 'incline-press': ['dumbbells', 'adj-bench'], 'shoulder-press': ['dumbbells'], 'pec-deck': ['dumbbells', 'bands'], 'lat-pulldown': ['pullup', 'bands'], 'row-machine': ['dumbbells', 'bands'],
  'hip-machine': ['bands'], 'assisted-pullup': ['bands', 'pullup'], 'decline-bench': ['adj-bench', 'dip-bars'], 'preacher-bench': ['dumbbells'], sled: ['dumbbells', 'kettlebells'],
  elliptical: ['bike', 'rope'], stairs: ['box', 'rope'], pool: ['bike', 'rower'], 'outdoor-bike': ['bike'],
}
