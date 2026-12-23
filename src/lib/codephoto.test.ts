import { afterEach, describe, expect, it, vi } from 'vitest'
import { codeInText } from './barcode'
import { looks, productCode } from './codephoto'
import { openReader } from './scanner'

const CODE = '3017620422003'
describe('a barcode on a photo', () => {
  it('passes over a QR code and a number that does not add up', () => {
    expect(productCode([{ text: 'https://example.com', format: 'qr_code' }, { text: '3017620422004', format: 'ean_13' }, { text: CODE, format: 'ean_13' }])).toBe(CODE)
    expect(productCode([{ text: CODE, format: 'qr_code' }])).toBeUndefined()
  })
  it('looks at the whole photo first, then every part of it, then turned, and never makes a huge picture', () => {
    for (const [w, h] of [[4000, 3000], [3000, 4000], [640, 480], [8000, 6000]]) {
      const l = looks({ width: w, height: h })
      expect(l[0]).toMatchObject({ x: 0, y: 0, w, h, turn: 0 })
      for (const x of l) { expect(Math.max(x.w, x.h) * x.scale).toBeLessThanOrEqual(4001); expect(x.x + x.w).toBeLessThanOrEqual(w); expect(x.y + x.h).toBeLessThanOrEqual(h) }
      expect(l.filter((x) => x.w < w)).toHaveLength(9); expect(l.some((x) => x.turn > 0)).toBe(true)
    }
  })
  it('reads the number under the bars when only that is clear', () => {
    expect(codeInText('Best before\n3 017620 422003\n400 g')).toBe(CODE); expect(codeInText('0 28400 00256 2')).toBeUndefined() // the last digit is wrong
    expect(codeInText('Call 1-800-555-0199 or 000000000000')).toBeUndefined()
  })
})
describe('the live camera', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock('./zxing') })
  it('gets our reader when the one of the phone sees nothing or breaks', async () => {
    for (const detect of [async () => [], async () => { throw new Error('broken') }]) {
      vi.resetModules(); vi.doMock('./zxing', () => ({ makeDetector: async () => ({ detect: async () => [{ rawValue: 'x', format: 'qr_code' }, { rawValue: CODE, format: 'ean_13' }] }) }))
      vi.stubGlobal('BarcodeDetector', class { static getSupportedFormats = async () => ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code']; detect = detect })
      const r = await (await import('./scanner')).openReader(), v = {} as HTMLVideoElement
      let seen
      for (let k = 0; k < 20 && !seen; k++) seen = await r.read(v)
      expect(seen).toEqual({ text: CODE, format: 'ean_13' })
    }
    expect(openReader).toBeTypeOf('function')
  })
})
