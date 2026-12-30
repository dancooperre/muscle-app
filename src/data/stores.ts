/**
 * Stores we open from the shopping list. A plain link: we earn nothing. `find` opens the store's own search for one
 * thing on the list, after a tap on it, so that store sees that word and nothing else. Add a line for more.
 * No store lets us fill and pay a cart from here (checked December 2026): Kroger needs a developer account and our
 * server, Instacart a key, and Walmart, DoorDash and Uber Eats have nothing for apps like this one.
 */
export interface Store { id: string; name: string; url: string; find?: string }
export const STORES: Store[] = [
  { id: 'walmart', name: 'Walmart', url: 'https://www.walmart.com/', find: 'https://www.walmart.com/search?q=' },
  { id: 'kroger', name: 'Kroger', url: 'https://www.kroger.com/', find: 'https://www.kroger.com/search?query=' },
  { id: 'costco', name: 'Costco', url: 'https://www.costco.com/' },
  { id: 'instacart', name: 'Instacart', url: 'https://www.instacart.com/', find: 'https://www.instacart.com/store/s?k=' },
  { id: 'doordash', name: 'DoorDash', url: 'https://www.doordash.com/' },
  { id: 'ubereats', name: 'Uber Eats', url: 'https://www.ubereats.com/' },
]
/** What to search for: "Canned black beans (drained)" is "canned black beans" in a store. */
export const searchWords = (name: string): string => name.replace(/\s*\([^)]*\)/g, '').replace(/,.*$/, '').trim().toLowerCase()
export const findLink = (s: Store, name: string): string | undefined => s.find && `${s.find}${encodeURIComponent(searchWords(name))}`
