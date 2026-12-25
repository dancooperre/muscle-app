/** Stores we open from the shopping list. A plain link: we send them nothing, and we earn nothing. Add a line for more. */
export interface Store { id: string; name: string; url: string }
export const STORES: Store[] = [
  { id: 'walmart', name: 'Walmart', url: 'https://www.walmart.com/' },
  { id: 'kroger', name: 'Kroger', url: 'https://www.kroger.com/' },
  { id: 'costco', name: 'Costco', url: 'https://www.costco.com/' },
  { id: 'instacart', name: 'Instacart', url: 'https://www.instacart.com/' },
  { id: 'doordash', name: 'DoorDash', url: 'https://www.doordash.com/' },
]
