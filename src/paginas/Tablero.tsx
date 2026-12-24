import { ArrowRight } from 'lucide-react'
import { conDato, dinero, hacer, sb, fechaHora, gestiona, num, rpc, tabla, useDatos, type Edicion, type Perfil } from '../base'
import { PROGRAMA } from './Formacion'
import { BarrasH, Cargando, Elegir, Estado, Falla, Medidor, Panel, Vacio } from '../ui'

export default function Tablero({ yo }: { yo: Perfil }) {
  const { datos: d, error, recargar } = useDatos(async () => {
    const [pro, met, act, prod, rub, asu, inf, hil, edi, des, req] = await Promise.all([tabla('proyecto'), tabla('metas'), tabla('actividades'), tabla('productos'), tabla('rubros'), tabla('asuntos', 'orden'), tabla('informes', 'creado', false), tabla('hilos', 'actividad', false), rpc('resumen_ediciones') as Promise<Edicion[]>, tabla('desembolsos'), tabla('requisitos')])
    return { pro: pro[0], met, act, prod, rub, asu, inf, hil, edi, des, req }
  }, [], 60000)
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  const monto = d.rub.reduce((a, r) => a + +r.monto, 0), ejec = d.rub.reduce((a, r) => a + +r.ejecutado, 0)
  const hechas = d.act.filter(a => a.estado === 'completada').length, aprob = d.prod.filter(p => p.estado === 'aprobado').length
  const tramo = d.des.filter(t => t.version === 'perfil' && t.estado === 'previsto').sort((a, b) => a.tramo - b.tramo)[0], req = d.req.filter(r => r.desembolso_id === tramo?.id)
  const abiertos = d.asu.filter(a => ['pendiente', 'en_preparacion'].includes(a.estado))
  const cifras: [string, string, number, number][] = [['Actividades completadas, según ECOM', `${hechas} de ${d.act.length}`, hechas, d.act.length], ['Productos aprobados con respaldo', `${aprob} de ${d.prod.length}`, aprob, d.prod.length], ['Gasto con comprobante aprobado', `${dinero(ejec)} de ${num(monto)}`, ejec, monto]]
  return <>
    <section className="hero"><div><h1>{d.pro?.nombre ?? 'Ecosistema IA Chaco'}</h1>{d.pro && <><p>{d.pro.descripcion}</p><p className="etapa"><Elegir editable={gestiona(yo.rol)} etiqueta="Etapa de la operación" valor={d.pro.etapa} opciones={['formulacion', 'aprobado', 'ejecucion', 'cerrado']} cambiar={async v => { await hacer(sb.from('proyecto').update({ etapa: v, nota_etapa: '' }).eq('id', 1)); recargar() }} />{d.pro.nota_etapa}</p></>}</div>
      <dl>{cifras.map(([t, v, a, b]) => <div key={t}><dt>{t}</dt><dd>{v}</dd><Medidor v={a} max={b} etiqueta={t} /></div>)}</dl></section>
    <div className="dos">
      <Panel foco="metas" t="Metas comprometidas"><ul className="metas">{d.met.map(m => <li key={m.id}><span>{m.indicador}</span><b>{num(m.actual)}<small> de {num(m.objetivo)}</small></b><Medidor v={+m.actual} max={+m.objetivo} etiqueta={m.indicador} /></li>)}</ul></Panel>
      <div>
        {tramo && req.length > 0 && <Panel foco="proximo" t={`Próximo desembolso: ${dinero(tramo.monto)}`} extra={<a className="enlace" href={`#presupuesto/desembolso:${tramo.id}`}>Ver requisitos <ArrowRight size={15} /></a>}><p>{req.filter(r => r.cumplido).length} de {req.length} requisitos cumplidos.</p><Medidor v={req.filter(r => r.cumplido).length} max={req.length} etiqueta="Requisitos cumplidos" /></Panel>}
        <Panel foco="pendientes" t="Por resolver" extra={<a className="enlace" href="#asuntos">Ver todo <ArrowRight size={15} /></a>}>
          {abiertos.length ? <ul className="lista">{abiertos.slice(0, 6).map(a => <li key={a.id}><a href="#asuntos">{a.titulo}<small>{a.responsable}</small></a><Estado e={a.estado} /></li>)}</ul> : <Vacio titulo="No hay pendientes abiertos" />}
        </Panel>
        <Panel foco="movimientos" t="Últimos movimientos">
          {d.hil.length + d.inf.length ? <ul className="lista">{[...d.inf.map(i => ({ id: i.id, t: i.titulo, h: '#informes/' + i.id, f: i.presentado || i.creado, d: 'Informe de ' + i.autor_nombre })), ...d.hil.map(h => ({ id: h.id, t: h.asunto, h: '#mensajes/' + h.id, f: h.actividad, d: 'Conversación' }))].sort((a, b) => b.f.localeCompare(a.f)).slice(0, 5).map(x => <li key={x.id}><a href={x.h}>{x.t}<small>{x.d}</small></a><time>{fechaHora(x.f)}</time></li>)}</ul>
            : <Vacio titulo="Todavía no hay movimientos">Los informes y mensajes aparecen acá.</Vacio>}
        </Panel></div></div>
    <Panel foco="formacion" t="Formación" extra={<a className="enlace" href="#formacion">Ver detalle <ArrowRight size={15} /></a>}>
      <div className="ediciones">{d.edi.map(e => <article key={e.id}><h3>{e.sede}<small>{PROGRAMA[e.programa]}</small></h3><p className="grande">{num(e.personas)}<small> personas</small></p>
        {e.sesiones.length ? <p>{num(e.cumplen)} asistieron al menos al {Math.round(e.umbral * 100)}% de los encuentros.</p> : <p>Sin encuentros cargados.</p>}
        {conDato(e.municipios, e.personas).length > 1 && <BarrasH datos={conDato(e.municipios, e.personas)} limite={5} />}</article>)}</div></Panel></>
}
