/** Web Push with nothing but WebCrypto: message encryption (RFC 8291, aes128gcm) and the VAPID signature (RFC 8292). */
const enc = new TextEncoder()
export const b64u = (b: ArrayBuffer | Uint8Array): string => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const unb64u = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const join = (...a: Uint8Array[]): Uint8Array<ArrayBuffer> => { const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of a) { out.set(x, at); at += x.length } return out }

async function hkdf(salt: Uint8Array<ArrayBuffer>, key: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, length: number): Promise<Uint8Array<ArrayBuffer>> {
  const k = await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, length * 8))
}
const ECDH = { name: 'ECDH', namedCurve: 'P-256' }

export interface Keys { p256dh: string; auth: string }
/** `fixed` is only for the test with the numbers printed in the standard. */
export async function encrypt(text: string, to: Keys, fixed?: { salt: Uint8Array<ArrayBuffer>; pair: CryptoKeyPair }): Promise<Uint8Array<ArrayBuffer>> {
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const pair = fixed?.pair ?? ((await crypto.subtle.generateKey(ECDH, true, ['deriveBits'])) as CryptoKeyPair)
  const mine = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer), theirs = unb64u(to.p256dh)
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, ECDH, false, []) }, pair.privateKey, 256))
  const ikm = await hkdf(unb64u(to.auth), secret, join(enc.encode('WebPush: info\0'), theirs, mine), 32)
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt'])
  const iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12)
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2]))))
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, body)
}

export interface Vapid { publicKey: string; privateKey: string; /** a web address or mailto: where a push service can reach the owner */ subject: string }
export async function newVapid(): Promise<{ publicKey: string; privateKey: string }> {
  const p = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  return { publicKey: b64u((await crypto.subtle.exportKey('raw', p.publicKey)) as ArrayBuffer), privateKey: ((await crypto.subtle.exportKey('jwk', p.privateKey)) as JsonWebKey).d! }
}
export async function vapidHeader(endpoint: string, v: Vapid, now: number): Promise<string> {
  const pub = unb64u(v.publicKey)
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: v.privateKey, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)) }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const part = (o: object) => b64u(enc.encode(JSON.stringify(o)))
  const head = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: v.subject })}`
  return `vapid t=${head}.${b64u(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head)))}, k=${v.publicKey}`
}

export async function send(to: { endpoint: string } & Keys, text: string, v: Vapid, now: number, get: typeof fetch = fetch): Promise<number> {
  const res = await get(to.endpoint, {
    method: 'POST',
    // an hour late is still useful, a day late is not
    headers: { Authorization: await vapidHeader(to.endpoint, v, now), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '3600', Urgency: 'high' },
    body: await encrypt(text, to),
  })
  return res.status
}
