import { useState } from 'react'
import { ArrowRight, Check, CircleDashed, Printer, Users } from 'lucide-react'
import { conDato, dinero, fecha, fechaHora, gestiona, hacer, num, rpc, sb, tabla, useDatos, type Edicion, type Fila, type Perfil } from '../base'
import { abierto, cerca, demoradas, DURACION, esMio, mesActual, plazo, proximoTramo, ritmo, transcurrido, type Pendiente } from '../avance'
import { BarrasH, Campo, Cargando, Elegir, Estado, Falla, Formulario, Medidor, Modal, Panel, Vacio } from '../ui'
import { PROGRAMA } from './Formacion'
import { useBandeja } from './Mensajes'
import Resumen from './Resumen'

type Cobertura = { personas: number; sin_municipio: number; municipios: { n: string; personas: number; certificados: number }[] }
export type Datos = Awaited<ReturnType<typeof cargar>>
async function cargar(yo: Perfil) {
  const si = <X,>(c: boolean, p: () => Promise<X[]>) => c ? p() : Promise.resolve([] as X[]), g = gestiona(yo.rol)
  const [pro, met, act, prod, rub, asu, inf, hil, edi, des, req, rie, dec, exp, cob, dat, evi, ale, acu] = await Promise.all([tabla('proyecto'), tabla('metas'), tabla('actividades'), tabla('productos'), tabla('rubros'), tabla('asuntos', 'orden'), tabla('informes', 'creado', false), tabla('hilos', 'actividad', false),
    rpc('resumen_ediciones') as Promise<Edicion[]>, tabla('desembolsos'), tabla('requisitos'), tabla('riesgos'), tabla('decisiones', 'numero', false), tabla('experiencias', 'creado'), rpc('cobertura') as Promise<Cobertura>,
    si(yo.rol !== 'fonplata', () => tabla('datos', 'orden')), si(g, () => tabla('evidencias', 'creado', true, ['estado', 'en_revision'])), si(g, () => tabla('alertas', 'creado')), si(!g, () => tabla('informe_acuses', 'creado', true, ['autor', yo.id]))])
  return { pro: pro[0] as Fila | undefined, met, act, prod, rub, asu, inf, hil, edi, des, req, rie, dec, exp, cob, dat, evi, ale, acu }
}
const Ver = ({ h, t = 'Ver todo' }: { h: string; t?: string }) => <a className="enlace" href={h}>{t} <ArrowRight size={15} /></a>

/** Cifras de la etapa: antes de la aprobación importan las respuestas; después, la ejecución. */
export function cifras(d: Datos): [string, string, number, number][] {
  const de = (t: string, a: number, b: number): [string, string, number, number] => [t, `${a} de ${b}`, a, b], obs = d.asu.filter(a => a.tipo === 'observacion'), cyd = d.asu.filter(a => ['consulta', 'definicion'].includes(a.tipo))
  const tramo = proximoTramo(d.des), req = d.req.filter(r => r.desembolso_id === tramo?.id), monto = d.rub.reduce((a, r) => a + +r.monto, 0), ejec = d.rub.reduce((a, r) => a + +r.ejecutado, 0)
  const cObs = de('Observaciones del Banco respondidas', obs.filter(a => !abierto(a)).length, obs.length), cReq = de('Requisitos del próximo desembolso', req.filter(r => r.cumplido).length, req.length), cProd = de('Productos aprobados con respaldo', d.prod.filter(p => p.estado === 'aprobado').length, d.prod.length)
  const etapa = d.pro?.etapa
  const l = etapa === 'formulacion' ? [cObs, de('Datos de ECOM completos', d.dat.filter(x => x.estado === 'completada').length, d.dat.length), de('Consultas y definiciones resueltas', cyd.filter(a => !abierto(a)).length, cyd.length), ...(d.dat.length ? [] : [cReq])]
    : etapa === 'aprobado' ? [cReq, cObs, cProd] : [de('Actividades completadas, según ECOM', d.act.filter(a => a.estado === 'completada').length, d.act.length), cProd, ['Gasto con comprobante aprobado', `${dinero(ejec)} de ${num(monto)}`, ejec, monto] as [string, string, number, number]]
  return l.filter(x => x[3] > 0)
}

export default function Tablero({ yo }: { yo: Perfil }) {
  const { datos: d, error, recargar } = useDatos(() => cargar(yo), [], 60000), [inicio, setInicio] = useState(false)
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  if (location.hash.split('/')[1] === 'resumen') return <Resumen d={d} yo={yo} />
  const ed = gestiona(yo.rol), etapa = d.pro?.etapa ?? 'formulacion', t = transcurrido(d.pro)
  const hoy = <Hoy key="hoy" d={d} yo={yo} />, aprobacion = <Aprobacion key="ap" d={d} yo={yo} />, metas = <Metas key="me" d={d} t={t} />, desembolso = <Desembolso key="de" d={d} />, pilotos = <Pilotos key="pi" d={d} />, riesgos = <Riesgos key="ri" d={d} />, mov = <Movimientos key="mo" d={d} />, atrasos = <Atrasos key="at" d={d} t={t} />, cobertura = <Territorio key="te" c={d.cob} />, formacion = <Formacion key="fo" d={d} />
  // Cada institución ve primero lo que le toca. En pantallas angostas, la primera columna va antes.
  const [izq, der, ancho] = etapa === 'formulacion'
    ? yo.rol === 'fonplata' ? [[aprobacion, metas], [hoy, desembolso, riesgos, mov], [cobertura, formacion]] : yo.rol === 'ialab' ? [[hoy, aprobacion], [pilotos, metas, mov], [formacion, cobertura]] : [[hoy, aprobacion], [desembolso, metas, mov], [cobertura, formacion]]
    : yo.rol === 'fonplata' ? [[hoy, metas], [desembolso, atrasos, riesgos, mov], [cobertura, formacion]] : yo.rol === 'ialab' ? [[hoy, metas], [pilotos, atrasos, mov], [formacion, cobertura]] : [[hoy, metas], [atrasos, desembolso, pilotos, riesgos, mov], [cobertura, formacion]]
  return <>
    <section className="hero"><div><div className="hero-t"><h1>{d.pro?.nombre ?? 'Ecosistema IA Chaco'}</h1><a className="boton sec" href="#tablero/resumen"><Printer size={16} />Resumen para imprimir</a></div>{d.pro && <><p>{d.pro.descripcion}</p><p className="etapa"><Elegir editable={ed} etiqueta="Etapa de la operación" valor={etapa} opciones={['formulacion', 'aprobado', 'ejecucion', 'cerrado']} cambiar={async v => { await hacer(sb.from('proyecto').update({ etapa: v, nota_etapa: '' }).eq('id', 1)); recargar() }} />
      {t !== null && <b>{t < 0 ? `Empieza el ${fecha(d.pro.inicio)}` : t >= DURACION ? `Terminaron los ${DURACION} meses previstos` : `Mes ${mesActual(t)} de ${DURACION}`}</b>}{d.pro.nota_etapa}
      {ed && ['aprobado', 'ejecucion'].includes(etapa) && <button className="enlace" onClick={() => setInicio(true)}>{d.pro.inicio ? 'Cambiar inicio' : 'Cargar fecha de inicio'}</button>}</p></>}</div>
      <dl>{cifras(d).map(([n, v, a, b]) => <div key={n}><dt>{n}</dt><dd>{v}</dd><Medidor v={a} max={b} etiqueta={n} /></div>)}</dl></section>
    <div className="dos"><div>{izq}</div><div>{der}</div></div>{ancho}
    {inicio && <Modal t="Inicio de la ejecución" cerrar={() => setInicio(false)}><Formulario boton="Guardar" enviar={async v => { await hacer(sb.from('proyecto').update({ inicio: v.inicio || null }).eq('id', 1)); setInicio(false); recargar() }}><Campo t="Fecha de inicio" ayuda="Desde ese día se cuentan los nueve meses y se mide si cada meta va en ritmo."><input name="inicio" type="date" defaultValue={d.pro?.inicio ?? ''} /></Campo></Formulario></Modal>}</>
}

function Hoy({ d, yo }: { d: Datos; yo: Perfil }) {
  const b = useBandeja(true), ed = gestiona(yo.rol), cuenta = (n: number, uno: string, varios: string) => n === 1 ? `1 ${uno}` : `${n} ${varios}`
  const mios = d.asu.filter(a => abierto(a) && esMio(yo.rol, a.responsable)), sinPlazo = mios.filter(a => !a.vence).length, respondidos = new Set(d.acu.map(a => a.informe_id))
  const leer = ed ? [] : d.inf.filter(i => i.estado === 'presentado' && i.autor !== yo.id && !respondidos.has(i.id)), altas = d.ale.filter(a => a.nivel === 'alta' && !a.resuelta && !a.descartada).length
  const lista: Pendiente[] = [
    ...b.acciones.map(a => ({ id: a.id, t: a.texto, d: `Se la pidió ${a.autor_nombre}`, h: '#mensajes/' + a.hilo_id, vence: a.vence })),
    ...mios.filter(a => cerca(a.vence)).map(a => ({ id: a.id, t: a.titulo, d: 'Observaciones', h: `#asuntos/observacion:${a.id}`, vence: a.vence })),
    ...d.dec.filter(x => x.estado === 'aprobada' && !x.cumplida && cerca(x.vence) && esMio(yo.rol, x.responsable)).map(x => ({ id: x.id, t: x.titulo, d: 'Decisión del comité', h: `#decisiones/decision:${x.id}`, vence: x.vence })),
    ...(altas ? [{ id: 'ale', t: cuenta(altas, 'alerta importante', 'alertas importantes'), d: 'Alertas', h: '#alertas' }] : []),
    ...(b.sin_leer.length ? [{ id: 'msj', t: cuenta(b.sin_leer.length, 'conversación sin leer', 'conversaciones sin leer'), d: 'Mensajes', h: '#mensajes' }] : []),
    ...(d.evi.length ? [{ id: 'evi', t: cuenta(d.evi.length, 'respaldo para revisar', 'respaldos para revisar'), d: 'Evidencias', h: '#evidencias' }] : []),
    ...leer.map(i => ({ id: i.id, t: i.titulo, d: `Informe de ${i.autor_nombre}, espera su respuesta`, h: '#informes/' + i.id }))]
    .sort((x: Pendiente, y: Pendiente) => (x.vence ?? '9999').localeCompare(y.vence ?? '9999'))
  const [todo, setTodo] = useState(false)
  return <Panel foco="hoy" t="Qué tengo que hacer">{lista.length ? <ul className="lista">{(todo ? lista : lista.slice(0, 7)).map(x => { const p = x.vence ? plazo(x.vence) : null; return <li key={x.id}><a href={x.h}>{x.t}<small>{x.d}</small></a>{p && <span className={p[1] ? 'plazo vencido' : 'plazo'}>{p[0]}</span>}</li> })}</ul> : <p>{ed && sinPlazo > 0 ? 'No hay nada con plazo cercano.' : 'No tiene nada pendiente.'}</p>}
    {lista.length > 7 && <button className="enlace" onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `Ver los ${lista.length}`}</button>}
    {ed && sinPlazo > 0 && <p className="nota">{sinPlazo === 1 ? 'Hay 1 tema a cargo de ECOM sin fecha' : `Hay ${sinPlazo} temas a cargo de ECOM sin fecha`}. Con un plazo cargado, aparecen acá. <a href="#asuntos">Poner plazos</a></p>}</Panel>
}

function Aprobacion({ d, yo }: { d: Datos; yo: Perfil }) {
  const obs = d.asu.filter(a => a.tipo === 'observacion'), otros = d.asu.filter(a => ['consulta', 'definicion'].includes(a.tipo) && abierto(a)), faltan = d.dat.filter(x => x.estado !== 'completada')
  const Fila = (a: Fila) => <li key={a.id}><a href={`#asuntos/observacion:${a.id}`}>{a.titulo}<small>{a.responsable}{a.vence && `, vence ${fecha(a.vence)}`}</small></a><Estado e={a.estado} /></li>
  return <Panel foco="aprobacion" t="Camino a la aprobación" extra={<Ver h="#asuntos" />}>
    <h3>{yo.rol === 'fonplata' ? 'Respuestas a sus observaciones' : 'Observaciones del Banco'}</h3>{obs.length ? <ul className="lista">{obs.map(Fila)}</ul> : <p>No hay observaciones cargadas.</p>}
    {yo.rol !== 'fonplata' && <><h3>Consultas y definiciones abiertas</h3>{otros.length ? <ul className="lista">{otros.map(Fila)}</ul> : <p>Están todas resueltas.</p>}
      <h3>Datos que faltan</h3>{faltan.length ? <><p>{faltan.length} de {d.dat.length} sin completar. <a href="#datos">{gestiona(yo.rol) ? 'Completar datos' : 'Ver datos'}</a></p><ul className="puntos">{faltan.slice(0, 5).map(x => <li key={x.id}><a href={`#datos/dato:${x.id}`}>{x.titulo}</a></li>)}</ul></> : <p>{d.dat.length ? 'Están todos completos.' : 'No hay datos solicitados.'}</p>}</>}</Panel>
}

function Metas({ d, t }: { d: Datos; t: number | null }) {
  return <Panel foco="metas" t="Metas comprometidas" extra={<Ver h="#plan" t="Ver el plan" />}><ul className="metas">{d.met.map(m => { const r = ritmo(m, t); return <li key={m.id}><span>{m.indicador}{r && <small className={'ritmo ' + r.e}>{r.texto}</small>}</span><b>{num(m.actual)}<small> de {num(m.objetivo)}</small></b><Medidor v={+m.actual} max={+m.objetivo} etiqueta={m.indicador} marca={r?.e === 'atrasada' || r?.e === 'bien' ? r.esperado : 0} /></li> })}</ul>
    <p className="nota">{t !== null ? 'La marca oscura indica lo esperado hoy si el avance fuera parejo durante los meses que el plan de trabajo le asigna a cada meta.' : d.pro?.etapa === 'ejecucion' ? 'Falta la fecha de inicio para saber si cada meta va en ritmo.' : d.pro?.etapa === 'cerrado' ? 'Resultado final.' : 'El ritmo se mide desde que empieza la ejecución.'}</p></Panel>
}
function Desembolso({ d }: { d: Datos }) {
  const tr = proximoTramo(d.des), req = d.req.filter(r => r.desembolso_id === tr?.id), si = req.filter(r => r.cumplido).length
  return tr && req.length > 0 ? <Panel foco="proximo" t={`Próximo desembolso: ${dinero(tr.monto)}`} extra={<Ver h={`#presupuesto/desembolso:${tr.id}`} t="Ver requisitos" />}><p>{si} de {req.length} requisitos cumplidos.</p><Medidor v={si} max={req.length} etiqueta="Requisitos cumplidos" /></Panel> : null
}
function Atrasos({ d, t }: { d: Datos; t: number | null }) {
  const l = demoradas(d.act, t)
  return <Panel foco="atrasos" t="Actividades atrasadas" extra={<Ver h="#plan" />}>{l.length ? <ul className="lista">{l.slice(0, 6).map(a => <li key={a.id}><a href={`#plan/actividad:${a.id}`}>{a.id} {a.titulo}<small>{a.responsable}, prevista hasta el mes {a.mes_fin}</small></a><Estado e={a.estado} /></li>)}</ul> : <p>{t === null ? 'Ninguna está marcada como demorada.' : 'Ninguna pasó el mes previsto.'}</p>}{l.length > 6 && <p className="nota">Y {l.length - 6} más en el plan de trabajo.</p>}</Panel>
}
function Pilotos({ d }: { d: Datos }) {
  return <Panel foco="pilotos" t="Pilotos" extra={<Ver h="#pilotos" />}>{d.exp.length ? <ul className="lista">{d.exp.map(x => <li key={x.id}><a href={`#pilotos/experiencia:${x.id}`}>{x.contexto}<small>{x.proceso}</small></a><Estado e={x.estado} /></li>)}</ul> : <p>Todavía no se cargó ninguna experiencia. La meta es evaluar pilotos en 4 contextos.</p>}</Panel>
}
function Riesgos({ d }: { d: Datos }) {
  const l = d.rie.filter(r => ['alto', 'medio'].includes(r.nivel)).sort((a, b) => a.nivel.localeCompare(b.nivel)), sin = d.rie.filter(r => r.nivel === 'sin_evaluar').length
  return <Panel foco="riesgos" t="Riesgos" extra={<Ver h="#plan/riesgos" />}>{l.length ? <ul className="lista">{l.map(r => <li key={r.id}><a href={`#plan/riesgo:${r.id}`}>{r.riesgo}<small>{r.mitigacion}</small></a><Estado e={r.nivel} /></li>)}</ul> : sin < d.rie.length && <p>Ninguno tiene nivel medio o alto.</p>}{sin > 0 && <p>{sin} de {d.rie.length} todavía sin evaluar.</p>}</Panel>
}
function Movimientos({ d }: { d: Datos }) {
  return <Panel foco="movimientos" t="Últimos movimientos">{d.hil.length + d.inf.length ? <ul className="lista">{[...d.inf.map(i => ({ id: i.id, t: i.titulo, h: '#informes/' + i.id, f: i.presentado || i.creado, d: 'Informe de ' + i.autor_nombre })), ...d.hil.map(h => ({ id: h.id, t: h.asunto, h: '#mensajes/' + h.id, f: h.actividad, d: 'Conversación' }))].sort((a, b) => b.f.localeCompare(a.f)).slice(0, 5).map(x => <li key={x.id}><a href={x.h}>{x.t}<small>{x.d}</small></a><time>{fechaHora(x.f)}</time></li>)}</ul>
    : <Vacio titulo="Todavía no hay movimientos">Los informes y mensajes aparecen acá.</Vacio>}</Panel>
}

const GRUPOS = { formados: ['Con agentes formados', Check], previos: ['Solo cursos anteriores', Users], sin: ['Sin participantes', CircleDashed] } as const
type Grupo = keyof typeof GRUPOS
export const grupo = (m: Cobertura['municipios'][number]): Grupo => m.certificados ? 'formados' : m.personas ? 'previos' : 'sin'
function Territorio({ c }: { c: Cobertura }) {
  const [ver, setVer] = useState<Grupo | ''>(''), l = c.municipios.map(m => ({ ...m, g: grupo(m) })), n = (g: Grupo) => l.filter(m => m.g === g).length
  return <Panel foco="cobertura" t="Cobertura territorial" extra={<Ver h="#formacion" t="Ver formación" />}><p>La meta es tener al menos un agente formado en los {l.length} municipios. Hay {n('formados')}.</p>
    <div className="filtros" role="group" aria-label="Municipios"><button aria-pressed={!ver} onClick={() => setVer('')}>Todos ({l.length})</button>{(Object.keys(GRUPOS) as Grupo[]).map(g => { const [t, I] = GRUPOS[g]; return <button key={g} aria-pressed={ver === g} onClick={() => setVer(g)}><I size={15} aria-hidden /> {t} ({n(g)})</button> })}</div>
    <ul className="municipios">{l.filter(m => !ver || m.g === ver).map(m => { const [t, I] = GRUPOS[m.g]; return <li key={m.n} className={m.g}><I size={15} role="img" aria-label={t} /><span>{m.n}</span>{m.personas > 0 && <b title={m.certificados ? 'Personas certificadas' : 'Personas inscriptas'}>{num(m.certificados || m.personas)}</b>}</li> })}</ul>{ver && !n(ver) && <p>Ninguno por ahora.</p>}
    {c.sin_municipio > 0 && <p className="nota">{num(c.sin_municipio)} de {num(c.personas)} personas no tienen un municipio de la lista en la nómina, así que puede haber más municipios alcanzados.</p>}</Panel>
}
function Formacion({ d }: { d: Datos }) {
  return <Panel foco="formacion" t="Formación" extra={<Ver h="#formacion" t="Ver detalle" />}><div className="ediciones">{d.edi.map(e => <article key={e.id}><h3>{e.sede}<small>{PROGRAMA[e.programa]}</small></h3><p className="grande">{num(e.personas)}<small> personas</small></p>
    {e.sesiones.length ? <p>{num(e.cumplen)} asistieron al menos al {Math.round(e.umbral * 100)}% de los encuentros.</p> : <p>Sin encuentros cargados.</p>}
    {conDato(e.municipios, e.personas).length > 1 && <BarrasH datos={conDato(e.municipios, e.personas)} limite={5} />}</article>)}</div></Panel>
}
