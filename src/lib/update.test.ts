import { describe, expect, it, vi } from 'vitest'
import { makeBackup, parseBackup } from './backup'
import { isNewer, latestVersion, updateApp, updateNote, versionText, type UpdateDeps } from './update'

const SCOPE = 'https://example.test/app/'
function phone(online = true) {
  const saved = new Map([['muscle-app', '{"state":{"profile":{"name":"Sam"},"sessions":{"2026-12-01":{}}},"version":7}'], ['muscle-theme', 'dark']])
  const files = new Set([`workbox-precache-v2-${SCOPE}`, 'workbox-precache-v2-https://example.test/other/'])
  const flags = new Map<string, string>()
  const unregister = vi.fn(async () => true), reload = vi.fn()
  const d: UpdateDeps = {
    latest: async () => (online ? { id: 'new', at: 2 } : undefined), scope: SCOPE, reload,
    worker: { getRegistration: async () => ({ scope: SCOPE, unregister }) },
    caches: { keys: async () => [...files], delete: async (k) => files.delete(k) },
    flag: { setItem: (k, v) => { flags.set(k, v) } },
  }
  return { saved, files, flags, unregister, reload, d }
}

describe('update app', () => {
  it('clears only this app\'s files and reloads, and every saved thing survives', async () => {
    const p = phone(), before = [...p.saved]
    const touch = vi.fn()
    vi.stubGlobal('localStorage', new Proxy({}, { get: () => touch }))
    vi.stubGlobal('indexedDB', new Proxy({}, { get: () => touch }))
    expect(await updateApp(p.d)).toBe(true)
    vi.unstubAllGlobals()
    expect(touch).not.toHaveBeenCalled()
    expect([...p.saved]).toEqual(before)
    expect([...p.files]).toEqual(['workbox-precache-v2-https://example.test/other/'])
    expect(p.unregister).toHaveBeenCalledOnce(); expect(p.reload).toHaveBeenCalledOnce()
  })
  it('changes nothing without internet, so the app keeps working offline', async () => {
    const p = phone(false)
    expect(await updateApp(p.d)).toBe(false)
    expect(p.files.size).toBe(2); expect(p.unregister).not.toHaveBeenCalled(); expect(p.reload).not.toHaveBeenCalled()
  })
  it('still reloads when the phone has no service worker or refuses', async () => {
    const p = phone()
    await updateApp({ ...p.d, worker: undefined, caches: { keys: async () => { throw new Error('no') }, delete: async () => false } })
    expect(p.reload).toHaveBeenCalledOnce()
  })
  it('says what happened, once', () => {
    const m = new Map([['muscle-updated-from', 'old']])
    const flag = { getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => { m.delete(k) } }
    const v = { id: 'abc1234', at: 1_766_400_000 }
    expect(updateNote(flag, v)).toContain(`Updated to version ${versionText(v)}`)
    expect(updateNote(flag, v)).toBeUndefined()
    m.set('muscle-updated-from', 'abc1234')
    expect(updateNote(flag, v)).toContain('newest version')
  })
  it('offers only a newer version, and ignores anything that is not a version', async () => {
    expect(isNewer({ id: 'b', at: 2 }, { id: 'a', at: 1 })).toBe(true)
    expect(isNewer({ id: 'a', at: 1 }, { id: 'a', at: 1 })).toBe(false)
    expect(isNewer({ id: 'old', at: 1 }, { id: 'a', at: 2 })).toBe(false)
    const get = (body: string, ok = true) => (async () => new Response(body, { status: ok ? 200 : 404 })) as unknown as typeof fetch
    expect(await latestVersion(get('{"id":"x","at":5}'))).toEqual({ id: 'x', at: 5 })
    expect(await latestVersion(get('<html>'))).toBeUndefined()
    expect(await latestVersion(get('{}', false))).toBeUndefined()
    expect(await latestVersion((async () => { throw new Error('offline') }) as unknown as typeof fetch)).toBeUndefined()
  })
  it('a backup from the old phone opens on a phone with nothing on it', () => {
    const raw = phone().saved.get('muscle-app')!
    const r = parseBackup(JSON.stringify(makeBackup(raw, 'dark')), 7)
    expect(r.ok && JSON.parse(r.storeJson).state.profile.name).toBe('Sam')
  })
})
