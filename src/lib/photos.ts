/** Progress photos. They are too big for localStorage, so they live in the phone's own database and never leave the phone. */
export interface Photo { id: string; date: string; blob: Blob }
const DB = 'muscle-app-photos', STORE = 'photos'

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' })
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction(STORE, mode), r = f(tx.objectStore(STORE))
      // a photo only counts as saved once the phone has written it
      tx.oncomplete = () => ok(r.result)
      tx.onerror = () => no(tx.error)
      tx.onabort = () => no(tx.error)
    })
  } finally { db.close() }
}
// stored as plain bytes: some iPhone versions lose Blobs in this database
interface Row { id: string; date: string; bytes: ArrayBuffer; type: string }
export const listPhotos = async (): Promise<Photo[]> => ((await run('readonly', (s) => s.getAll())) as Row[]).map((x) => ({ id: x.id, date: x.date, blob: new Blob([x.bytes], { type: x.type }) })).sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1))
export const addPhoto = async (date: string, blob: Blob): Promise<void> => { const buf = await blob.arrayBuffer(); await run('readwrite', (s) => s.put({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, date, bytes: buf, type: blob.type } satisfies Row)) }
export const deletePhoto = async (id: string): Promise<void> => { await run('readwrite', (s) => s.delete(id)) }
/** Only for "Erase all my data". */
export const erasePhotos = (): Promise<void> => new Promise((ok) => { if (typeof indexedDB === 'undefined') return ok(); const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => ok() })

/** The size a picture gets so its long side fits. Never bigger than it was. */
export const fitSize = (w: number, h: number, max = 1280): { w: number; h: number } => { const k = Math.min(1, max / Math.max(w, h, 1)); return { w: Math.round(w * k), h: Math.round(h * k) } }
/** Redrawing makes the file small, and drops hidden details such as the place it was taken. */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const { w, h } = fitSize(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas')
    c.width = w; c.height = h
    c.getContext('2d')!.drawImage(img, 0, 0, w, h)
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('empty picture'))), 'image/jpeg', 0.85))
  } finally { URL.revokeObjectURL(url) }
}
