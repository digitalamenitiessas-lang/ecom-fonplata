// Datos que puede usar un informe, ya calculados y con su origen. La IA no hace cuentas: copia estos valores.
import type { Hecho } from './texto.ts'
export type Publico = 'ecom' | 'ialab' | 'fonplata'
type F = Record<string, any>
const num = (n: any, d = 2) => Number(n).toLocaleString('es-AR', { maximumFractionDigits: d })
const usd = (n: any) => 'US$ ' + Number(n).toLocaleString('es-AR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })
const pct = (a: any, b: any) => Number(b) ? num(a / b * 100, 1) + '%' : 'sin base de cálculo'
export const dia = (f: string) => new Date(f.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
/** Fecha local de Argentina: un registro de las 22 h no pasa al día siguiente. */
const enArg = (f: string) => f.length > 10 ? new Date(f).toLocaleDateString('sv', { timeZone: 'America/Argentina/Cordoba' }) : f
const EST: Record<string, string> = { pendiente: 'pendiente', en_curso: 'en curso', completada: 'completada', demorada: 'demorada', en_elaboracion: 'en elaboración', en_revision: 'en revisión', aprobado: 'aprobado', previsto: 'previsto', solicitado: 'solicitado', recibido: 'recibido', formulacion: 'en formulación', ejecucion: 'en ejecución', cerrado: 'cerrado', seleccion: 'en selección', linea_base: 'en medición de la línea de base', implementacion: 'con la IA en marcha', evaluada: 'evaluada', sin_evaluar: 'sin evaluar', planificada: 'planificada', finalizada: 'finalizada', en_preparacion: 'en preparación', respondido: 'respondido' }
const est = (e: string) => EST[e] ?? String(e).replaceAll('_', ' ')
const TEMAS: Record<string, string[] | null> = {
  avance: null, cierre: null, formacion: ['general', 'formacion', 'actividades', 'productos', 'metas', 'decisiones', 'riesgos'],
  financiero: ['general', 'presupuesto', 'desembolsos', 'decisiones', 'metas'], respuesta: ['general', 'asuntos', 'componentes', 'metas', 'presupuesto', 'desembolsos', 'pilotos', 'riesgos'],
}

export async function reunir(leer: (ruta: string, cuerpo?: unknown) => Promise<any>, inf: F, publico: Publico, notas = ''): Promise<Hecho[]> {
  const t = (n: string, o = 'id') => leer(`/rest/v1/${n}?select=*&order=${o}`)
  const [pro, comp, act, prod, metas, rub, des, req, evi, rie, dec, asu, inform, edi, pil] = await Promise.all([t('proyecto'), t('componentes'), t('actividades'), t('productos'), t('metas'), t('rubros'), t('desembolsos'), t('requisitos'), t('evidencias'), t('riesgos'), t('decisiones', 'numero'), t('asuntos', 'orden'), t('informes', 'presentado.desc'), leer('/rest/v1/rpc/resumen_ediciones', {}), leer('/rest/v1/rpc/resultado_pilotos', {})]) as F[][]
  // El informe no puede contar más de lo que ve quien lo recibe, aunque lo escriba ECOM.
  const externo = publico === 'fonplata'
  const evid = evi.filter(e => e.estado === 'aprobado' || (publico === 'ecom') || (publico === 'ialab' && e.objeto !== 'rubro'))
  const decis = dec.filter(d => externo ? d.estado === 'aprobada' && d.visible_fonplata : d.estado !== 'rechazada'), asun = asu.filter(a => !externo || a.visible_fonplata)
  const en = (f?: string | null) => !!f && (!inf.desde || enArg(f) >= inf.desde) && (!inf.hasta || enArg(f) <= inf.hasta), periodo = !!(inf.desde || inf.hasta)
  const r: Hecho[] = [], ap = evid.filter(e => e.estado === 'aprobado')
  const pon = (tema: string, id: string, texto: string, ruta?: string, general?: boolean) => { r.push({ id, tema, texto: texto.replace(/\s+/g, ' ').trim(), ...(ruta && { ruta }), ...(general && { general }) }) }
  const suma = (l: F[], k: string) => l.reduce((a, x) => a + Number(x[k]), 0), n = (l: F[], e: string) => l.filter(x => x.estado === e).length

  const p = pro[0] ?? {}, total = suma(rub, 'monto'), gastado = suma(rub, 'ejecutado')
  pon('general', 'proyecto', `${p.nombre ?? 'Proyecto'}. ${p.descripcion ?? ''} Etapa: ${est(p.etapa ?? '')}. ${p.nota_etapa ?? ''} Tiene ${comp.length} componentes.`, 'tablero', true)
  pon('general', 'periodo', periodo ? `El informe cubre ${inf.desde ? 'desde el ' + dia(inf.desde) : 'desde el inicio'} ${inf.hasta ? 'hasta el ' + dia(inf.hasta) : 'hasta hoy'}.${inf.periodo ? ` Período: ${inf.periodo}.` : ''}` : `El informe no tiene fechas de período.${inf.periodo ? ` Se lo identifica como ${inf.periodo}.` : ''}`, undefined, true)
  pon('general', 'corte', `Datos de la plataforma al ${dia(enArg(new Date().toISOString()))}.`, undefined, true)

  // Informe anterior del mismo tipo y destino, para poder decir qué cambió.
  const previo = inform.filter(i => i.id !== inf.id && i.tipo === inf.tipo && i.estado === 'presentado' && (publico === 'ecom' || i[`para_${publico}`])).sort((a, b) => String(b.presentado).localeCompare(String(a.presentado)))[0]
  if (previo) pon('general', 'anterior', `El informe anterior de este tipo es «${previo.titulo}», presentado el ${dia(enArg(previo.presentado))}.`, `informes/${previo.id}`)
  else pon('general', 'anterior', 'No hay informes anteriores presentados de este tipo: no hay con qué comparar.')

  for (const c of comp) {
    const a = act.filter(x => x.componente_id === c.id), q = prod.filter(x => x.componente_id === c.id), u = rub.filter(x => x.componente_id === c.id)
    pon('componentes', `componente:${c.id}`, `Componente ${c.id}, ${c.nombre}. Objetivo: ${c.objetivo} Actividades: ${n(a, 'completada')} completadas de ${a.length}, ${n(a, 'en_curso')} en curso, ${n(a, 'demorada')} demoradas y ${n(a, 'pendiente')} pendientes. Productos aprobados: ${n(q, 'aprobado')} de ${q.length}. Presupuesto ejecutado: ${usd(suma(u, 'ejecutado'))} de ${usd(suma(u, 'monto'))} (${pct(suma(u, 'ejecutado'), suma(u, 'monto'))}).`, `plan/componente:${c.id}`)
  }
  pon('componentes', 'avance-total', `Total del proyecto: ${n(act, 'completada')} de ${act.length} actividades completadas (${pct(n(act, 'completada'), act.length)}), ${n(act, 'en_curso')} en curso y ${n(act, 'demorada')} demoradas. Productos aprobados con respaldo: ${n(prod, 'aprobado')} de ${prod.length} (${pct(n(prod, 'aprobado'), prod.length)}). El estado de las actividades lo declara ECOM.`, 'plan')
  const solo1 = (l: F[]) => inf.tipo === 'formacion' ? l.filter(x => x.componente_id === 1) : l
  for (const a of solo1(act)) pon('actividades', `actividad:${a.id}`, `Actividad ${a.id}, ${a.titulo}: ${est(a.estado)}. Prevista entre el mes ${a.mes_inicio} y el mes ${a.mes_fin}. Responsable: ${a.responsable}.`, `plan/actividad:${a.id}`)
  for (const q of solo1(prod)) {
    const s = evid.filter(e => e.objeto === 'producto' && e.objeto_id === q.id), a = s.filter(e => e.estado === 'aprobado')
    pon('productos', `producto:${q.id}`, `Producto «${q.titulo}» (componente ${q.componente_id}): ${est(q.estado)}. ${a.length ? `Respaldo aprobado: ${a.map(e => `«${e.titulo}», del ${dia(e.fecha)}`).join('; ')}.` : 'Sin respaldo aprobado.'}${externo ? '' : ` Respaldos en revisión: ${s.filter(e => e.estado === 'en_revision').length}.`}`, `plan/producto:${q.id}`)
  }
  for (const m of solo1(metas)) {
    const antes = previo?.datos?.metas?.find((x: F) => x.n === m.indicador)?.a
    pon('metas', `meta:${m.id}`, `Meta «${m.indicador}» (${m.meta}): ${num(m.actual)} de ${num(m.objetivo)} (${pct(m.actual, m.objetivo)}). Faltan ${num(Math.max(0, m.objetivo - m.actual))}.${antes != null ? ` En el informe anterior: ${num(antes)}. Diferencia: ${num(m.actual - antes)}.` : ''}`, `plan/meta:${m.id}`)
  }
  pon('metas', 'metas-total', `Metas cumplidas: ${metas.filter(m => +m.actual >= +m.objetivo).length} de ${metas.length}. Con algún avance: ${metas.filter(m => +m.actual > 0 && +m.actual < +m.objetivo).length}. Sin avance: ${metas.filter(m => !+m.actual).length}.`, 'plan/metas')

  pon('presupuesto', 'presupuesto-total', `Presupuesto total: ${usd(total)}. Ejecutado con comprobantes aprobados: ${usd(gastado)} (${pct(gastado, total)}). Saldo: ${usd(total - gastado)}.`, 'presupuesto/ejecucion')
  for (const u of rub) pon('presupuesto', `rubro:${u.id}`, `Rubro «${u.detalle}» (componente ${u.componente_id}): ejecutado ${usd(u.ejecutado)} de ${usd(u.monto)} (${pct(u.ejecutado, u.monto)}). Saldo: ${usd(u.monto - u.ejecutado)}.`, `presupuesto/rubro:${u.id}`)
  const gasto = ap.filter(e => e.objeto === 'rubro' && en(e.fecha))
  if (periodo) pon('presupuesto', 'gasto-periodo', `Comprobantes aprobados con fecha dentro del período: ${gasto.length}, por ${usd(suma(gasto, 'valor'))}.`, 'presupuesto/ejecucion')
  for (const e of gasto) pon('presupuesto', `evidencia:${e.id}`, `Comprobante «${e.titulo}», del ${dia(e.fecha)}, por ${usd(e.valor)}, del rubro «${rub.find(u => u.id === e.objeto_id)?.detalle ?? ''}».`, `evidencias/evidencia:${e.id}`)
  if (periodo) { const l = ap.filter(e => e.objeto === 'producto' && en(e.fecha)); pon('productos', 'productos-periodo', `Respaldos de productos aprobados con fecha dentro del período: ${l.length}.${l.map(e => ` «${prod.find(q => q.id === e.objeto_id)?.titulo ?? ''}», del ${dia(e.fecha)}.`).join('')}`, 'evidencias') }
  for (const d of des.filter(x => x.version === 'perfil')) {
    const q = req.filter(x => x.desembolso_id === d.id), si = q.filter(x => x.cumplido), no = q.filter(x => !x.cumplido)
    pon('desembolsos', `desembolso:${d.id}`, `Tramo ${d.tramo}: ${d.pct}%, ${usd(d.monto)}, ${d.mes}, ${est(d.estado)}. Condición: ${d.condicion}. Requisitos cumplidos: ${si.length} de ${q.length}.${si.length ? ` Cumplidos: ${si.map(x => x.descripcion).join('; ')}.` : ''}${no.length ? ` Pendientes: ${no.map(x => x.descripcion).join('; ')}.` : ''}`, `presupuesto/desembolso:${d.id}`)
  }
  for (const e of edi) {
    const con = (l: F[]) => l.filter(x => x.n !== 'Sin dato'), mun = con(e.municipios), s = e.sesiones as string[], del = s.filter(en)
    const PROG: F = { antecedente: 'Es un antecedente: no suma a las metas de la cooperación', cooperacion: 'Suma a la meta de personas certificadas', referentes: 'Suma a la meta de referentes de IA' }
    pon('formacion', `edicion:${e.id}`, `Curso «${e.nombre}», sede ${e.sede}: ${est(e.estado)}. ${PROG[e.programa]}. Personas inscriptas: ${num(e.personas)}. Encuentros: ${s.length}${s.length ? ` (${s.map(dia).join('; ')})` : ''}.${periodo ? ` Encuentros dentro del período: ${del.length}.` : ''} ${s.length ? `Cumplen la asistencia mínima de ${num(e.umbral * 100, 1)}%: ${num(e.cumplen)} (${pct(e.cumplen, e.personas)}). Asistentes por encuentro: ${s.map((_, i) => num(e.por_sesion[i + 1] ?? 0)).join(', ')}.` : ''} Certificados emitidos: ${num(e.certificados)}. ${mun.length ? `Municipios declarados: ${mun.length}. Los de más personas: ${mun.slice(0, 5).map(m => `${m.n} (${num(m.c)})`).join(', ')}.` : ''} Personas sin municipio reconocido: ${num(e.sin_municipio)}.`, 'formacion')
  }
  for (const x of pil) pon('pilotos', `experiencia:${x.id}`, `Experiencia de piloto «${x.contexto}, ${x.proceso}»: ${est(x.estado)}. ${x.muestra ? `Muestra fijada: ${x.muestra} actuaciones por grupo; medidas ${x.n_base} sin IA y ${x.n_asistido} con IA.` : 'Sin muestra fijada.'}${x.reduccion != null ? ` Tiempo promedio: ${num(x.min_base, 1)} minutos sin IA y ${num(x.min_asistido, 1)} con IA. ${+x.reduccion >= 0 ? 'Reducción' : 'Aumento'} del tiempo: ${num(Math.abs(x.reduccion), 1)}%. Calidad: ${num(x.cal_base, 1)} sin IA y ${num(x.cal_asistido, 1)} con IA, sobre 100. Resultados con fuente: ${num(x.fue_base, 1)}% sin IA y ${num(x.fue_asistido, 1)}% con IA.` : ' Sin comparación disponible.'} ${x.completa ? (x.mejora ? 'Muestra completa: cumple la mejora comprometida de 15% sin pérdida de calidad ni trazabilidad.' : 'Muestra completa: no cumple la mejora comprometida de 15% sin pérdida de calidad ni trazabilidad.') : 'Muestra incompleta: el resultado es parcial y no permite concluir.'}`, `pilotos/experiencia:${x.id}`)
  for (const d of decis) pon('decisiones', `decision:${d.id}`, `Decisión ${d.numero} del comité, ${est(d.estado)}, del ${dia(d.fecha)}${periodo ? (en(d.fecha) ? ' (dentro del período)' : ' (fuera del período)') : ''}: ${d.titulo}. ${d.detalle} Responsable: ${d.responsable}.${d.vence ? ` Plazo: ${dia(d.vence)}, ${d.cumplida ? 'cumplida' : d.vence < enArg(new Date().toISOString()) ? 'vencido sin cumplir' : 'todavía no vencido'}.` : ''}`, `decisiones/decision:${d.id}`)
  for (const x of rie) pon('riesgos', `riesgo:${x.id}`, `Riesgo: ${x.riesgo}. Nivel: ${est(x.nivel)}. Mitigación prevista: ${x.mitigacion}.`, `plan/riesgo:${x.id}`)
  for (const a of asun) pon('asuntos', `observacion:${a.id}`, `Asunto «${a.titulo}», ${est(a.estado)}. ${a.detalle} Responsable: ${a.responsable}. ${a.respuesta ? `Respuesta de ECOM: ${a.respuesta}` : 'Sin respuesta cargada.'}`, `asuntos/observacion:${a.id}`)
  const temas = TEMAS[inf.tipo], sale = temas ? r.filter(h => temas.includes(h.tema)) : r
  return [...sale, ...aportes(notas)]
}
/** Lo que aporta una persona es una fuente más, pero identificada como tal. El id depende del texto para no cambiar entre versiones. */
export const aportes = (notas: string): Hecho[] => [...new Set(notas.split(/\n+/).map(x => x.trim()).filter(Boolean))].map(x => ({ id: 'nota:' + [...x].reduce((a, c) => (a * 31 + c.codePointAt(0)!) >>> 0, 7).toString(36), tema: 'aporte del equipo', texto: x }))
