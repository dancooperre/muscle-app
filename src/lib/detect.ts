import type { Phone } from './types'

export function detectPhone(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): Phone {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iphone'
  if (/Android/i.test(ua)) return 'android'
  return 'other'
}
