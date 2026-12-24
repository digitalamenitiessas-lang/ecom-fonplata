import { useEffect, useState } from 'react'
import { ArrowLeft, Plus, Printer, RefreshCw } from 'lucide-react'
import { conDato, dinero, fecha, fechaHora, gestiona, hacer, mensajeError, num, rpc, sb, tabla, useDatos, type Edicion, type Fila, type Perfil } from '../base'
import { Campo, Cargando, Estado, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'

const TIPOS: Record<string, [string, string]> = {
  avance: ['Avance del proyecto', '## Resumen del período\n\n\n## Actividades realizadas\n\n\n## Dificultades y medidas\n\n\n## Próximos pasos\n'],
  formacion: ['Formación', '## Contenidos dictados\n\n\n## Participación\n\n\n## Consultas de los participantes\n\n\n## Recomendaciones\n'],
  financiero: ['Ejecución financiera', '## Gastos del período\n\n\n## Reasignaciones\n\n\n## Previsión del próximo período\n'],
  respuesta: ['Respuesta a observaciones', '## Presentación\n\n\n## Aclaraciones\n'],
  cierre: ['Cierre', '## Resultados alcanzados\n\n\n## Productos entregados\n\n\n## Continuidad\n'],
}
/** Toma los datos vigentes. Quedan guardados en el informe para que no cambien después. */
async function foto(tipo: string): Promise<Fila> {
  const d: Fila = { al: new Date().toISOString() }
  if (['avance', 'cierre'].includes(tipo)) { const [c, a, p] = await Promise.all([tabla('componentes'), tabla('actividades'), tabla('productos')]); d.componentes = c.map(x => ({ n: x.nombre, act: a.filter(y => y.componente_id === x.id).length, hechas: a.filter(y => y.componente_id === x.id && y.estado === 'completada').length, prod: p.filter(y => y.componente_id === x.id).length, aprob: p.filter(y => y.componente_id === x.id && y.estado === 'aprobado').length })); d.metas = (await tabla('metas')).map(m => ({ n: m.indicador, a: +m.actual, o: +m.objetivo }))
    const [e, q, t, m] = await Promise.all([tabla('evidencias', 'fecha'), tabla('requisitos'), tabla('desembolsos'), tabla('metas')]); d.tramos = t.filter(x => x.version === 'perfil').map(x => ({ n: x.tramo, m: +x.monto, r: q.filter(y => y.desembolso_id === x.id).length, c: q.filter(y => y.desembolso_id === x.id && y.cumplido).length }))
    d.respaldos = e.filter(x => x.estado === 'aprobado' && ['producto', 'meta', 'requisito'].includes(x.objeto)).map(x => ({ d: (x.objeto === 'producto' ? p.find(y => y.id === x.objeto_id)?.titulo : x.objeto === 'meta' ? m.find(y => y.id === x.objeto_id)?.indicador : q.find(y => y.id === x.objeto_id)?.descripcion) ?? '', t: x.titulo, l: x.enlace }))
    d.pilotos = (await rpc('resultado_pilotos') as Fila[]).map(x => ({ n: `${x.contexto}, ${x.proceso}`, r: x.reduccion, k: x.completa, ok: x.mejora, e: x.estado })) }
  if (['financiero', 'avance', 'cierre'].includes(tipo)) d.rubros = (await tabla('rubros')).map(r => ({ n: r.detalle, m: +r.monto, e: +r.ejecutado }))
  if (tipo === 'formacion') d.ediciones = (await rpc('resumen_ediciones') as Edicion[]).map(e => ({ n: `${e.nombre}, ${e.sede}`, p: e.personas, s: e.sesiones.length, c: e.cumplen, u: e.umbral, mun: conDato(e.municipios, e.personas).length, cert: e.certificados }))
  if (tipo === 'respuesta') d.asuntos = (await tabla('asuntos', 'orden')).filter(a => a.visible_fonplata).map(a => ({ t: a.titulo, d: a.detalle, r: a.respuesta }))
  return d
}
const Tabla = ({ cab, filas }: { cab: string[]; filas: (string | number)[][] }) => <div className="desliza"><table><thead><tr>{cab.map((c, i) => <th key={c} className={i ? 'n' : ''}>{c}</th>)}</tr></thead><tbody>{filas.map((f, i) => <tr key={i}>{f.map((v, j) => <td key={j} className={j ? 'n' : ''}>{typeof v === 'number' ? num(v) : v}</td>)}</tr>)}</tbody></table></div>
function Datos({ d }: { d: Fila }) {
  return <>{d.asuntos?.map((a: Fila, i: number) => <section key={i}><h3>{i + 1}. {a.t}</h3><p className="nota">{a.d}</p><p className="texto">{a.r || 'Sin respuesta cargada.'}</p></section>)}
    {d.componentes && <section><h3>Avance por componente</h3><Tabla cab={['Componente', 'Actividades completadas', 'Productos aprobados']} filas={d.componentes.map((c: Fila) => [c.n, `${c.hechas} de ${c.act}`, `${c.aprob} de ${c.prod}`])} /></section>}
    {d.metas && <section><h3>Metas</h3><Tabla cab={['Indicador', 'Alcanzado', 'Meta']} filas={d.metas.map((m: Fila) => [m.n, m.a, m.o])} /></section>}
    {d.tramos && <section><h3>Requisitos de cada desembolso</h3><Tabla cab={['Tramo', 'Monto (US$)', 'Requisitos cumplidos']} filas={d.tramos.map((t: Fila) => [`Tramo ${t.n}`, t.m, `${t.c} de ${t.r}`])} /></section>}
    {d.pilotos?.length > 0 && <section><h3>Pilotos</h3><Tabla cab={['Experiencia', 'Reducción del tiempo', 'Resultado']} filas={d.pilotos.map((x: Fila) => [x.n, x.r == null ? 'Sin datos' : `${num(x.r)}%`, x.e !== 'evaluada' ? 'En curso' : x.ok ? 'Cumple la meta' : 'No cumple la meta'])} /></section>}
    {d.respaldos?.length > 0 && <section><h3>Respaldos aprobados</h3><ul className="respaldos-hoja">{d.respaldos.map((x: Fila, i: number) => <li key={i}>{x.d}: <a href={x.l} target="_blank" rel="noreferrer">{x.t}</a></li>)}</ul></section>}
    {d.rubros && <section><h3>Ejecución presupuestaria (US$)</h3><Tabla cab={['Rubro', 'Previsto', 'Ejecutado']} filas={[...d.rubros.map((r: Fila) => [r.n, r.m, r.e]), ['Total', d.rubros.reduce((a: number, r: Fila) => a + r.m, 0), d.rubros.reduce((a: number, r: Fila) => a + r.e, 0)]]} /></section>}
    {d.ediciones && <section><h3>Ediciones de formación</h3><Tabla cab={['Edición', 'Personas', 'Encuentros', 'Cumplen asistencia', 'Certificados', 'Municipios']} filas={d.ediciones.map((e: Fila) => [e.n, e.p, e.s, e.s ? `${num(e.c)} (mínimo ${Math.round(e.u * 100)}%)` : 'Sin encuentros', e.cert ?? 0, e.mun || 'Sin dato'])} /></section>}</>
}
const destinos = (i: Fila) => ['ECOM', i.para_ialab && 'IALAB', i.para_fonplata && 'FONPLATA'].filter(Boolean).join(', ')

export default function Informes({ yo }: { yo: Perfil }) {
  const { datos, error, recargar } = useDatos(() => tabla('informes', 'creado', false), [], 60000); const [nuevo, setNuevo] = useState(false)
  const [id, setId] = useState(location.hash.split('/')[1] ?? '')
  useEffect(() => { const f = () => setId(location.hash.split('/')[1] ?? ''); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const i = datos.find(x => x.id === id); if (i) return <Uno key={i.id + i.estado} i={i} yo={yo} recargar={recargar} />
  const crea = yo.rol !== 'fonplata'
  return <><Titulo t="Informes" acciones={crea && <button className="boton" onClick={() => setNuevo(true)}><Plus size={17} />Nuevo informe</button>}>{crea ? 'Toman los datos vigentes de la plataforma. Una vez presentados no se modifican.' : 'Informes presentados al Banco.'}</Titulo>
    <Panel>{datos.length ? <ul className="lista grande">{datos.map(x => <li key={x.id}><a href={'#informes/' + x.id}>{x.titulo}<small>{TIPOS[x.tipo][0]}{x.periodo && `, ${x.periodo}`}. {x.autor_nombre}, {fecha(x.presentado ?? x.creado)}. Destino: {destinos(x)}</small></a><Estado e={x.estado} /></li>)}</ul> : <Vacio titulo={crea ? 'Todavía no hay informes' : 'Todavía no hay informes presentados'}>{crea && 'Cree el primero: los datos se completan solos.'}</Vacio>}</Panel>
    {nuevo && <Modal t="Nuevo informe" cerrar={() => setNuevo(false)}><Formulario boton="Crear borrador" enviar={async d => { const r = await hacer(sb.from('informes').insert({ titulo: d.titulo, tipo: d.tipo, periodo: d.periodo, cuerpo: TIPOS[d.tipo][1], datos: await foto(d.tipo), para_ialab: d.ialab === 'on', para_fonplata: d.fonplata === 'on' }).select()); setNuevo(false); recargar(); location.hash = 'informes/' + r[0].id }}>
      <Campo t="Tipo"><select name="tipo">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Campo><Campo t="Título"><input name="titulo" required /></Campo><Campo t="Período"><input name="periodo" placeholder="Enero de 2027" /></Campo>
      {gestiona(yo.rol) ? <fieldset><legend>Quién lo recibe al presentarlo</legend><label className="tilde"><input type="checkbox" name="fonplata" />FONPLATA</label><label className="tilde"><input type="checkbox" name="ialab" />IALAB</label></fieldset> : <p className="nota">Lo recibe ECOM, que coordina la presentación al Banco.</p>}</Formulario></Modal>}</>
}
function Uno({ i, yo, recargar }: { i: Fila; yo: Perfil; recargar: () => void }) {
  const puede = i.estado === 'borrador' && (gestiona(yo.rol) || i.autor === yo.id); const [conf, setConf] = useState(false); const [e2, setE2] = useState('')
  const [cuerpo, setCuerpo] = useState(i.cuerpo as string); const ac = useDatos(() => tabla('informe_acuses', 'creado', true, ['informe_id', i.id]), [i.id])
  const guardar = async (v: Fila = {}) => { await hacer(sb.from('informes').update({ cuerpo, ...v }).eq('id', i.id)); setE2(''); recargar() }
  const intentar = (p: Promise<unknown>) => p.catch(x => setE2(mensajeError(x)))
  return <><div className="barra"><a className="enlace" href="#informes"><ArrowLeft size={16} />Informes</a><div className="acciones"><Estado e={i.estado} /><button className="boton sec" onClick={() => print()}><Printer size={16} />Imprimir o guardar PDF</button>{puede && <><button className="boton sec" onClick={() => intentar(foto(i.tipo).then(datos => guardar({ datos })))}><RefreshCw size={16} />Actualizar datos</button><button className="boton sec" onClick={() => intentar(guardar())}>Guardar</button><button className="boton" onClick={() => setConf(true)}>Presentar</button></>}</div></div>{e2 && <Falla>{e2}</Falla>}
    <article className="hoja"><header><img src="/logos/ecom-color.png" alt="ECOM" /><img src="/logos/fonplata.png" alt="FONPLATA, Banco de Desarrollo" /><img src="/logos/ialab.svg" alt="UBA IALAB" /></header>
      <h1>{i.titulo}</h1><p className="nota">{TIPOS[i.tipo][0]}{i.periodo && `, ${i.periodo}`}. {i.autor_nombre}. {i.presentado ? `Presentado el ${fecha(i.presentado)}` : 'Borrador sin presentar'}.</p>
      {puede && <Campo t="Texto del informe" ayuda="Las líneas que empiezan con ## son títulos."><textarea className="solo-pantalla" rows={16} value={cuerpo} onChange={x => setCuerpo(x.target.value)} /></Campo>}
      <div className={puede ? 'solo-papel' : ''}>{cuerpo.split(/^## /m).filter(x => x.trim()).map((s, k) => { const [t, ...r] = s.split('\n'), con = k > 0 || cuerpo.startsWith('## '); if (con && !r.join('').trim()) return null; return <section key={k}>{con ? <h3>{t}</h3> : <p>{t}</p>}<p className="texto">{r.join('\n').trim()}</p></section> })}</div>
      <Datos d={i.datos} />{i.datos.al && <p className="nota">Datos de la plataforma al {fechaHora(i.datos.al)}.</p>}</article>
    {i.estado === 'presentado' && <Panel t="Recepción" className="solo-pantalla"><ul className="notas">{ac.datos?.map(a => <li key={a.id}><Estado e={a.resultado} /> <small>{a.autor_nombre}, {fechaHora(a.creado)}</small>{a.comentario && <p className="texto">{a.comentario}</p>}</li>)}</ul>{!ac.datos?.length && i.autor === yo.id && <p className="nota">Todavía nadie acusó recibo.</p>}
      {i.autor !== yo.id && <Formulario limpiar boton="Enviar" enviar={async d => { if (d.r === 'observado' && !d.c.trim()) throw new Error('Escriba qué observa.'); await hacer(sb.from('informe_acuses').insert({ informe_id: i.id, resultado: d.r, comentario: d.c })); ac.recargar() }}><Campo t="Respuesta"><select name="r"><option value="recibido">Acusar recibo</option><option value="aprobado">Aprobar</option><option value="observado">Hacer observaciones</option></select></Campo><Campo t="Comentario"><textarea name="c" rows={3} /></Campo></Formulario>}</Panel>}
    {conf && <Modal t="Presentar informe" cerrar={() => setConf(false)}><p>Lo van a poder leer: {destinos(i)}. Después de presentarlo no se puede modificar.</p><Formulario boton="Presentar informe" enviar={async () => { await guardar({ estado: 'presentado' }); setConf(false) }}>{null}</Formulario></Modal>}</>
}
