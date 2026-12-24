// Notificaciones push con el cifrado estándar (RFC 8291) y la firma del servidor (RFC 8292). Sin dependencias.
const utf = new TextEncoder()
export const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
export const de64 = (t: string) => Uint8Array.from(atob(t.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))
const pegar = (...p: Uint8Array[]) => { const r = new Uint8Array(p.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length } return r }
const CURVA = { name: 'ECDH', namedCurve: 'P-256' }, FIRMA = { name: 'ECDSA', namedCurve: 'P-256' }
async function derivar(secreto: Uint8Array, sal: Uint8Array, info: Uint8Array, largo: number) {
  const k = await crypto.subtle.importKey('raw', secreto as BufferSource, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal as BufferSource, info: info as BufferSource }, k, largo * 8))
}

/** Solo el navegador de destino puede leer el resultado: ni Google ni Apple ven el aviso. */
export async function cifrar(texto: string, p256dh: string, auth: string, prueba?: { par: CryptoKeyPair; sal: Uint8Array }) {
  const suya = de64(p256dh), sal = prueba?.sal ?? crypto.getRandomValues(new Uint8Array(16))
  const par = prueba?.par ?? await crypto.subtle.generateKey(CURVA, true, ['deriveBits']) as CryptoKeyPair
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  const comun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', suya as BufferSource, CURVA, false, []) }, par.privateKey, 256))
  const ikm = await derivar(comun, de64(auth), pegar(utf.encode('WebPush: info\0'), suya, mia), 32)
  const clave = await derivar(ikm, sal, utf.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await derivar(ikm, sal, utf.encode('Content-Encoding: nonce\0'), 12)
  const k = await crypto.subtle.importKey('raw', clave as BufferSource, 'AES-GCM', false, ['encrypt'])
  const cuerpo = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, k, pegar(utf.encode(texto), new Uint8Array([2])) as BufferSource))
  return pegar(sal, new Uint8Array([0, 0, 16, 0, mia.length]), mia, cuerpo)
}

export async function parNuevo() {
  const p = await crypto.subtle.generateKey(FIRMA, true, ['sign', 'verify']) as CryptoKeyPair
  return { publica: b64(await crypto.subtle.exportKey('raw', p.publicKey)), privada: JSON.stringify(await crypto.subtle.exportKey('jwk', p.privateKey)) }
}
export async function firmante(publica: string, privada: string, contacto: string) {
  const k = await crypto.subtle.importKey('jwk', JSON.parse(privada), FIRMA, false, ['sign']), hechas: Record<string, Promise<string>> = {}
  return (endpoint: string) => {
    const aud = new URL(endpoint).origin
    return hechas[aud] ??= (async () => {
      const t = [{ typ: 'JWT', alg: 'ES256' }, { aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contacto }].map(x => b64(utf.encode(JSON.stringify(x)))).join('.')
      return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, utf.encode(t)))}, k=${publica}`
    })()
  }
}
