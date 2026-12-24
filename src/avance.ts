import type { Fila, Rol } from './base'

export const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
const dias = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5)
export const DURACION = 9

/** Meses de ejecución transcurridos, con decimales. Sin fecha de inicio no se puede medir el ritmo. */
export function transcurrido(pro?: Fila, dia = hoy()) {
  if (!pro?.inicio || pro.etapa !== 'ejecucion') return null
  const [a, m, d] = pro.inicio.split('-').map(Number), [a2, m2, d2] = dia.split('-').map(Number)
  return (a2 - a) * 12 + m2 - m + (d2 - d) / 31
}
export const mesActual = (t: number) => Math.floor(t) + 1
export type Ritmo = { e: 'cumplida' | 'espera' | 'bien' | 'atrasada'; texto: string; esperado: number }
/** Compara la meta con un avance parejo dentro de los meses que le asigna el plan de trabajo. */
export function ritmo(m: Fila, t: number | null): Ritmo | null {
  if (t === null) return null
  const parte = Math.max(0, Math.min(1, (t - (m.mes_desde - 1)) / (m.mes_hasta - m.mes_desde + 1))), esperado = Math.floor(+m.objetivo * parte)
  if (+m.actual >= +m.objetivo) return { e: 'cumplida', texto: 'Cumplida', esperado }
  if (t < m.mes_desde - 1) return { e: 'espera', texto: `Empieza en el mes ${m.mes_desde}`, esperado }
  return +m.actual >= esperado ? { e: 'bien', texto: `En ritmo, hasta el mes ${m.mes_hasta}`, esperado } : { e: 'atrasada', texto: `Atrasada: a esta altura se esperaban ${esperado.toLocaleString('es-AR')}`, esperado }
}

export const abierto = (a: Fila) => ['pendiente', 'en_preparacion'].includes(a.estado)
export const demoradas = (act: Fila[], t: number | null) => act.filter(a => a.estado !== 'completada' && (a.estado === 'demorada' || (t !== null && t >= a.mes_fin)))
export const proximoTramo = (des: Fila[]) => des.filter(t => t.version === 'perfil' && t.estado === 'previsto').sort((a, b) => a.tramo - b.tramo)[0]
/** El responsable es texto libre, por ejemplo «ECOM / IALAB». */
export const esMio = (rol: Rol, responsable: string) => ['admin', 'ecom'].includes(rol) ? /ecom/i.test(responsable) : rol === 'ialab' ? /ialab/i.test(responsable) : /fonplata|banco/i.test(responsable)

export type Pendiente = { id: string; t: string; d: string; h: string; vence?: string | null }
/** Plazo en palabras, con lo vencido marcado. */
export function plazo(v: string): [string, boolean] {
  const n = dias(hoy(), v)
  return n < -1 ? [`Venció hace ${-n} días`, true] : n === -1 ? ['Venció ayer', true] : n === 0 ? ['Vence hoy', false] : n === 1 ? ['Vence mañana', false] : [`Vence en ${n} días`, false]
}
export const cerca = (v?: string | null, margen = 14) => !!v && dias(hoy(), v) <= margen
