// Alta de usuarios y restablecimiento de claves. Solo para administradores.
// La clave de servicio vive acá, en el servidor: nunca llega al navegador.
const DOMINIO = 'interno.invalid' // correo técnico de quien ingresa con usuario; no recibe mensajes
const ROLES = ['admin', 'ecom', 'ialab', 'fonplata', 'inscripto']
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS' }
const fin = (status: number, cuerpo: unknown) => new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } })
class Error4 extends Error { status: number; constructor(m: string, s = 400) { super(m); this.status = s } }

const PALABRAS = 'arbol arena arroyo barco bosque brisa cabra camino campo canoa carta cedro ceibo cerro cielo cobre coral costa cuarzo dorado faro flor fuego globo hierro hoja huerta isla jardin lago lapacho libro lino luna madera mango mapa mesa molino monte nieve norte nube palma piedra plata playa pluma puente puerto quinta rama resina roble rueda sauce selva silla sol tierra trigo valle viento verano'.split(' ')
/** Clave fácil de dictar, con palabras elegidas para que no salga nada inconveniente: Lago-ceibo-norte-4827 */
export function claveProvisoria() {
  const azar = (n: number) => { const tope = Math.floor(2 ** 32 / n) * n, b = new Uint32Array(1); do crypto.getRandomValues(b); while (b[0] >= tope); return b[0] % n }
  const p = [0, 0, 0].map(() => PALABRAS[azar(PALABRAS.length)]).join('-')
  return `${p[0].toUpperCase()}${p.slice(1)}-${String(azar(10000)).padStart(4, '0')}`
}

export async function atender(q: Request, base: string, servicio: string): Promise<Response> {
  if (q.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (q.method !== 'POST') return fin(405, { error: 'Método no admitido.' })
  // Las claves nuevas van solo en apikey; las heredadas son JWT y también van como Bearer.
  const cab: Record<string, string> = { apikey: servicio, 'content-type': 'application/json', ...(servicio.startsWith('sb_') ? {} : { authorization: `Bearer ${servicio}` }) }
  const pedir = async (metodo: string, ruta: string, cuerpo?: unknown, headers = cab) => {
    const r = await fetch(base + ruta, { method: metodo, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined })
    const t = await r.text(); let d: any = null; try { d = t ? JSON.parse(t) : null } catch { /* sin cuerpo útil */ }
    return { ok: r.ok, status: r.status, d }
  }
  const rpc = async (n: string, args: unknown) => {
    const r = await pedir('POST', `/rest/v1/rpc/${n}`, args)
    if (r.ok) return
    if (r.d?.code === '23505') throw new Error4('Esa persona o ese usuario ya tiene acceso.')
    if (r.d?.code === '42501') throw new Error4('Su rol no permite esta acción.', 403)
    throw new Error4(r.d?.code === '22023' ? r.d.message : 'No se pudo guardar el usuario.')
  }
  try {
    const ficha = /^Bearer (.+)$/.exec(q.headers.get('authorization') || '')?.[1]
    const yo = ficha ? await pedir('GET', '/auth/v1/user', undefined, { apikey: servicio, authorization: `Bearer ${ficha}` }) : null
    if (!yo?.ok || !yo.d?.id) return fin(401, { error: 'La sesión venció. Vuelva a ingresar.' })
    const quien = yo.d.id as string
    const p = await pedir('GET', `/rest/v1/perfiles?select=rol,activo,clave_provisoria&id=eq.${quien}`)
    const perfil = p.d?.[0]
    if (!p.ok || perfil?.rol !== 'admin' || !perfil.activo || perfil.clave_provisoria) return fin(403, { error: 'Su rol no permite esta acción.' })

    const e = await q.json().catch(() => ({})) as Record<string, unknown>
    const texto = (k: string) => typeof e[k] === 'string' ? (e[k] as string).trim() : ''
    const clave = claveProvisoria()

    if (e.accion === 'crear') {
      const nombre = texto('nombre'), rol = texto('rol'), persona = texto('persona') || null
      let u = texto('usuario').toLowerCase()
      if (/^[\d.\s]+$/.test(u)) u = u.replace(/\D/g, '') // DNI con puntos
      const esCorreo = u.includes('@')
      if (!nombre || nombre.length > 120) throw new Error4('Falta el nombre.')
      if (!ROLES.includes(rol)) throw new Error4('Elija un rol.')
      if (esCorreo ? !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u) || u.endsWith('@' + DOMINIO) : !/^[a-z0-9][a-z0-9._-]{2,39}$/.test(u)) throw new Error4('El usuario tiene que ser un correo o un nombre de 3 a 40 letras sin tilde, números, puntos o guiones, sin espacios.')
      const email = esCorreo ? u : `${u}@${DOMINIO}`
      const a = await pedir('POST', '/auth/v1/admin/users', { email, password: clave, email_confirm: true })
      if (!a.ok) throw new Error4(a.d?.error_code === 'email_exists' || /already|registered/i.test(a.d?.msg || '') ? 'Ese usuario ya existe.' : 'No se pudo crear el usuario.')
      try { await rpc('registrar_usuario', { p_quien: quien, p_id: a.d.id, p_email: email, p_nombre: nombre, p_rol: rol, p_usuario: esCorreo ? null : u, p_persona: persona }) }
      catch (x) { await pedir('DELETE', `/auth/v1/admin/users/${a.d.id}`); throw x } // no dejar cuentas a medias
      return fin(200, { usuario: u, clave })
    }
    if (e.accion === 'restablecer') {
      const id = texto('id')
      if (!/^[0-9a-f-]{36}$/.test(id) || id === quien) throw new Error4('Cambie su propia contraseña desde Mi cuenta.')
      // Primero se bloquea y se cierran las sesiones. Cambiar la clave quita la marca, por eso se registra de nuevo.
      await rpc('registrar_clave', { p_quien: quien, p_id: id, p_listo: false })
      const a = await pedir('PUT', `/auth/v1/admin/users/${id}`, { password: clave })
      if (!a.ok) throw new Error4('No se pudo restablecer la contraseña.')
      await rpc('registrar_clave', { p_quien: quien, p_id: id, p_listo: true })
      return fin(200, { clave })
    }
    throw new Error4('Acción desconocida.')
  } catch (x) {
    return x instanceof Error4 ? fin(x.status, { error: x.message }) : fin(500, { error: 'No se pudo completar la acción.' })
  }
}
