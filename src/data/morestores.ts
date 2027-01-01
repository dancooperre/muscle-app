import type { Store } from './stores'

/** Stores of the Kroger company: same key, real prices and aisles (src/lib/kroger.ts). */
export const KROGER_FAMILY = ['Kroger', 'Ralphs', 'Fred Meyer', 'King Soopers', 'City Market', "Fry's Food", "Smith's", 'Dillons', "Baker's", 'Gerbes', 'Harris Teeter', "Mariano's", "Pick 'n Save", 'Metro Market', 'Food 4 Less', 'Foods Co', 'QFC', 'Pay Less', 'JayC', 'Ruler Foods']
/** Known by name when someone types it. They share no prices with apps like this one, so this is only their own site. */
export const MORE_STORES: Store[] = [
  { id: 'wholefoods', name: 'Whole Foods', url: 'https://www.wholefoodsmarket.com/' },
  { id: 'traderjoes', name: "Trader Joe's", url: 'https://www.traderjoes.com/' },
  { id: 'meijer', name: 'Meijer', url: 'https://www.meijer.com/' },
  { id: 'wegmans', name: 'Wegmans', url: 'https://www.wegmans.com/' },
  { id: 'albertsons', name: 'Albertsons', url: 'https://www.albertsons.com/' },
  { id: 'vons', name: 'Vons', url: 'https://www.vons.com/' },
  { id: 'jewel', name: 'Jewel-Osco', url: 'https://www.jewelosco.com/' },
  { id: 'acme', name: 'Acme Markets', url: 'https://www.acmemarkets.com/' },
  { id: 'tomthumb', name: 'Tom Thumb', url: 'https://www.tomthumb.com/' },
  { id: 'randalls', name: 'Randalls', url: 'https://www.randalls.com/' },
  { id: 'foodlion', name: 'Food Lion', url: 'https://www.foodlion.com/' },
  { id: 'giantfood', name: 'Giant Food', url: 'https://www.giantfood.com/' },
  { id: 'gianteagle', name: 'Giant Eagle', url: 'https://www.gianteagle.com/' },
  { id: 'stopandshop', name: 'Stop & Shop', url: 'https://www.stopandshop.com/' },
  { id: 'shoprite', name: 'ShopRite', url: 'https://www.shoprite.com/' },
  { id: 'hyvee', name: 'Hy-Vee', url: 'https://www.hy-vee.com/' },
  { id: 'winco', name: 'WinCo Foods', url: 'https://www.wincofoods.com/' },
  { id: 'sprouts', name: 'Sprouts', url: 'https://www.sprouts.com/' },
  { id: 'winndixie', name: 'Winn-Dixie', url: 'https://www.winndixie.com/' },
  { id: 'pigglywiggly', name: 'Piggly Wiggly', url: 'https://www.pigglywiggly.com/' },
  { id: 'bjs', name: "BJ's Wholesale Club", url: 'https://www.bjs.com/' },
  { id: 'lidl', name: 'Lidl', url: 'https://www.lidl.com/' },
  { id: 'brookshires', name: "Brookshire's", url: 'https://www.brookshires.com/' },
  { id: 'centralmarket', name: 'Central Market', url: 'https://www.centralmarket.com/' },
  { id: 'savealot', name: 'Save A Lot', url: 'https://www.savealot.com/' },
  { id: 'dollargeneral', name: 'Dollar General', url: 'https://www.dollargeneral.com/' },
]
