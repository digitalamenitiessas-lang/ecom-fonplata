import { createClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'

export const sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

export type Rol = 'admin' | 'ecom' | 'ialab' | 'fonplata' | 'inscripto'
export type Perfil = { id: string; email: string; nombre: string; rol: Rol; activo: boolean; usuario: string | null; persona_id: string | null; clave_provisoria: boolean }
export type Fila = Record<string, any>
export const ROLES: Record<Rol, string> = { admin: 'Administración ECOM', ecom: 'Equipo ECOM', ialab: 'UBA IALAB', fonplata: 'FONPLATA', inscripto: 'Inscripto' }
/** Se ingresa con correo, usuario corto o DNI. Los dos últimos usan un correo técnico que no recibe mensajes. */
export const aCorreo = (u: string) => { const x = u.trim().toLowerCase(); return x.includes('@') ? x : `${/^[\d.\s]+$/.test(x) ? x.replace(/\D/g, '') : x}@interno.invalid` }
export async function usuarios(cuerpo: Fila): Promise<{ usuario?: string; clave: string }> {
  const { data, error } = await sb.functions.invoke('usuarios', { body: cuerpo })
  if (error) { const d = await (error as any).context?.json?.().catch(() => null); throw new Error(d?.error || 'No hay conexión con el servidor. Vuelva a intentar.') }
  return data
}
export const gestiona = (r: Rol) => r === 'admin' || r === 'ecom'

export const dinero = (n: number | string) => 'US$\u00a0' + Number(n).toLocaleString('es-AR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })
export const num = (n: number) => Number(n).toLocaleString('es-AR')
export const fecha = (s?: string | null) => s ? new Date(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''
export const fechaHora = (s: string) => new Date(s).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })

export function mensajeError(e: any): string {
  const m = String(e?.message || e || '')
  if (e?.code === '42501') return 'Su rol no permite esta acción.'
  if (e?.code === '23505') return 'Ya existe un registro con esos datos.'
  if (/Invalid login/i.test(m)) return 'El usuario o la contraseña no coinciden.'
  if (/different from the old/i.test(m)) return 'Elija una contraseña distinta de la provisoria.'
  if (/rate limit|security purposes/i.test(m)) return 'Hubo demasiados intentos. Espere unos minutos y vuelva a intentar.'
  if (/fetch|network/i.test(m)) return 'No hay conexión con el servidor. Revise su red y vuelva a intentar.'
  return m || 'No se pudo completar la acción.'
}

/** Carga datos y permite volver a pedirlos. `cada` refresca en segundo plano. */
export function useDatos<T>(pedir: () => Promise<T>, claves: unknown[] = [], cada = 0) {
  const [datos, setDatos] = useState<T>(); const [error, setError] = useState(''); const [v, setV] = useState(0)
  useEffect(() => {
    let vivo = true
    const ir = () => pedir().then(d => { if (vivo) { setDatos(d); setError('') } }, e => vivo && setError(mensajeError(e)))
    ir()
    const t = cada ? setInterval(() => { if (!document.hidden) ir() }, cada) : 0
    return () => { vivo = false; clearInterval(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...claves, v])
  return { datos, error, recargar: useCallback(() => setV(x => x + 1), []) }
}
export async function tabla(nombre: string, orden = 'id', asc = true, filtro?: [string, string]): Promise<Fila[]> {
  let q = sb.from(nombre).select('*'); if (filtro) q = q.eq(...filtro)
  const { data, error } = await q.order(orden, { ascending: asc }); if (error) throw error
  return data as Fila[]
}
export async function rpc(nombre: string, args?: Fila) { const { data, error } = await sb.rpc(nombre, args); if (error) throw error; return data }
export async function hacer(p: PromiseLike<{ data?: any; error: any }>) { const { data, error } = await p; if (error) throw error; return data }

/** Dato confiable solo si lo tiene la mayoría de las personas. */
export const conDato = (l: { n: string; c: number }[], total: number) => { const c = l.filter(x => x.n !== 'Sin dato'); return c.reduce((a, x) => a + x.c, 0) * 2 >= total ? c : [] }

export type Edicion = { id: string; nombre: string; sede: string; estado: string; sesiones: string[]; umbral: number; nota: string | null; programa: 'antecedente' | 'cooperacion' | 'referentes'; nota_minima: number | null; certificados: number; sin_municipio: number; personas: number; verificar: number; cumplen: number; por_cantidad: Record<string, number>; por_sesion: Record<string, number>; municipios: { n: string; c: number }[]; entidades: { n: string; c: number }[] }
