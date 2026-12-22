// Makes the key pair that proves reminders come from this server. Run it once: node keys.mjs
const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
console.log('VAPID_PUBLIC  ', Buffer.from(await crypto.subtle.exportKey('raw', publicKey)).toString('base64url'))
console.log('VAPID_PRIVATE ', (await crypto.subtle.exportKey('jwk', privateKey)).d, ' (secret, never commit it)')
