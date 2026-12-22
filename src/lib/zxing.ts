import { BarcodeDetector, prepareZXingModule, type BarcodeFormat } from 'barcode-detector/ponyfill'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'

/** The file comes from our own site, never from a CDN. */
export async function makeDetector(formats: string[]) {
  await prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? new URL(wasmUrl, document.baseURI).href : prefix + path) }, fireImmediately: true })
  return new BarcodeDetector({ formats: formats as BarcodeFormat[] })
}
