// Envía las notificaciones push. La base la llama con un número de lote de un solo uso: sin él no se lee ni se envía nada.
import { cifrar, firmante, parNuevo } from './empuje.ts'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' }
const fin = (status: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } })
const CONTACTO = 'https://www.ecom.com.ar'
type Envio = { id: string; endpoint: string; p256dh: string; auth: string; aviso: unknown }

export async function atender(q: Request, base: string, servicio: string, salir: typeof fetch = fetch): Promise<Response> {
  if (q.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (q.method !== 'POST') return fin(405, { error: 'Método no admitido.' })
  const e = await q.json().catch(() => null)
  const rpc = async (fn: string, d: unknown) => {
    const r = await fetch(`${base}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: servicio, 'content-type': 'application/json', ...(servicio.startsWith('sb_') ? {} : { authorization: `Bearer ${servicio}` }) }, body: JSON.stringify(d) })
    if (!r.ok) throw new Error(`La base no respondió (${r.status}).`)
    const t = await r.text(); return t ? JSON.parse(t) : null
  }
  try {
    // La clave pública identifica al servidor ante el navegador; no es secreta. La primera vez se genera el par y la privada queda en la base.
    if (e?.accion === 'clave') {
      let publica = await rpc('claves_avisos', {})
      if (!publica) { const p = await parNuevo(); publica = await rpc('claves_avisos', { p_publica: p.publica, p_privada: p.privada }) }
      return fin(200, { publica })
    }
    const lote = String(e?.lote ?? '')
    const t = /^[0-9a-f-]{36}$/i.test(lote) ? await rpc('tomar_avisos', { p_lote: lote }) : null
    if (!t) return fin(401, { error: 'Lote inválido.' })
    if (!t.privada) return fin(409, { error: 'Falta generar las claves.' })
    const firmar = await firmante(t.publica, t.privada, CONTACTO), vencidos: string[] = [], fallas: Record<string, number> = {}; let enviados = 0
    const enviar = async (d: Envio) => {
      let s = 0
      for (let intento = 0; intento < 2; intento++) {
        if (intento) await new Promise(f => setTimeout(f, 1500))
        s = await (async () => {
          const r = await salir(d.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), body: await cifrar(JSON.stringify(d.aviso), d.p256dh, d.auth) as BodyInit,
            headers: { authorization: await firmar(d.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' } })
          await r.body?.cancel(); return r.status
        })().catch(() => 0)
        if (s && s !== 429 && s < 500) break
      }
      if (s >= 200 && s < 300) enviados++; else if (s === 404 || s === 410) vencidos.push(d.id); else fallas[s] = (fallas[s] ?? 0) + 1
    }
    const cola = [...t.envios as Envio[]]
    await Promise.all(Array.from({ length: 20 }, async () => { for (let d; (d = cola.shift());) await enviar(d) }))
    if (vencidos.length) await rpc('soltar_vencidos', { p_ids: vencidos })
    if (Object.keys(fallas).length) console.warn('Avisos sin entregar por código', fallas)
    return fin(200, { enviados, vencidos: vencidos.length, fallas })
  } catch (x) {
    console.error(x instanceof Error ? x.message : x)
    return fin(502, { error: 'No se pudieron enviar los avisos.' })
  }
}
