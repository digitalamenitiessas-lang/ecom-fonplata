import { useState } from 'react'
import { ArrowLeft, Printer } from 'lucide-react'
import { dinero, fecha, num, type Perfil } from '../base'
import { abierto, cerca, demoradas, DURACION, hoy, mesActual, plazo, proximoTramo, ritmo, transcurrido } from '../avance'
import { nombreEstado } from '../ui'
import { cifras, grupo, type Datos } from './Tablero'

/** Resumen de una página. La versión para FONPLATA incluye solo lo que el Banco ya puede ver en la plataforma. */
export default function Resumen({ d: todo, yo }: { d: Datos; yo: Perfil }) {
  const [interno, setInterno] = useState(false)
  const d: Datos = interno ? todo : { ...todo, asu: todo.asu.filter(a => a.visible_fonplata), dec: todo.dec.filter(x => x.visible_fonplata), dat: [] }
  const t = transcurrido(d.pro), obs = d.asu.filter(a => a.tipo === 'observacion'), otros = d.asu.filter(a => ['consulta', 'definicion'].includes(a.tipo) && abierto(a)), faltan = d.dat.filter(x => x.estado !== 'completada')
  const tr = proximoTramo(d.des), req = d.req.filter(r => r.desembolso_id === tr?.id), falta = req.filter(r => !r.cumplido), riesgos = d.rie.filter(r => ['alto', 'medio'].includes(r.nivel)), sin = d.rie.filter(r => r.nivel === 'sin_evaluar').length, atras = demoradas(d.act, t)
  const dec = d.dec.filter(x => x.estado === 'aprobada').slice(0, 4), vence = [...d.asu.filter(a => abierto(a) && cerca(a.vence, 30)), ...d.dec.filter(x => x.estado === 'aprobada' && !x.cumplida && cerca(x.vence, 30))].sort((a, b) => a.vence.localeCompare(b.vence)), l = d.cob.municipios
  return <><div className="barra"><a className="enlace" href="#tablero"><ArrowLeft size={16} />Tablero</a><div className="acciones">{yo.rol !== 'fonplata' && <select aria-label="Versión del resumen" value={interno ? 'i' : 'b'} onChange={e => setInterno(e.target.value === 'i')}><option value="b">Para FONPLATA</option><option value="i">Para el comité, uso interno</option></select>}<button className="boton" onClick={() => print()}><Printer size={16} />Imprimir o guardar PDF</button></div></div>
    <article className="hoja sintesis"><header><img src="/logos/ecom-color.png" alt="ECOM" /><img src="/logos/fonplata.png" alt="FONPLATA, Banco de Desarrollo" /><img src="/logos/ialab.svg" alt="UBA IALAB" /></header>
      <h1>{d.pro?.nombre}</h1><p>{interno && <b>Uso interno de ECOM e IALAB. </b>}Estado al {fecha(hoy())}. {nombreEstado(d.pro?.etapa ?? '')}{t !== null && t >= 0 && `, mes ${Math.min(DURACION, mesActual(t))} de ${DURACION}`}. {d.pro?.nota_etapa}</p>
      <dl>{cifras(d).map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl>
      {obs.length > 0 && d.pro?.etapa === 'formulacion' && <section><h2>Observaciones del Banco</h2><table><tbody>{obs.map(a => <tr key={a.id}><td>{a.titulo}</td><td>{a.responsable}</td><td>{nombreEstado(a.estado)}</td></tr>)}</tbody></table></section>}
      {interno && otros.length > 0 && <section><h2>Consultas y definiciones abiertas</h2><p>{otros.map(a => a.titulo).join('; ')}.</p></section>}
      {interno && faltan.length > 0 && <section><h2>Datos que faltan: {faltan.length} de {d.dat.length}</h2><p>{faltan.map(x => x.titulo).join('; ')}.</p></section>}
      {interno && vence.length > 0 && <section><h2>Próximos vencimientos</h2><table><tbody>{vence.slice(0, 6).map(x => <tr key={x.id}><td>{x.titulo}</td><td>{x.responsable}</td><td>{plazo(x.vence)[0]}</td></tr>)}</tbody></table></section>}
      <section><h2>Metas comprometidas</h2><table><tbody>{d.met.map(m => <tr key={m.id}><td>{m.indicador}</td><td>{num(m.actual)} de {num(m.objetivo)}</td>{t !== null && <td>{ritmo(m, t)?.texto}</td>}</tr>)}</tbody></table></section>
      <section><h2>Cobertura territorial</h2><p>{l.filter(m => grupo(m) === 'formados').length} de {l.length} municipios con agentes formados por la cooperación. En {l.filter(m => grupo(m) === 'previos').length} hubo participantes solo en cursos anteriores.{d.cob.sin_municipio > 0 && ` En la nómina, ${num(d.cob.sin_municipio)} de ${num(d.cob.personas)} personas no tienen un municipio de la lista.`}</p></section>
      {tr && req.length > 0 && <section><h2>Próximo desembolso: {dinero(tr.monto)}</h2><p>{req.length - falta.length} de {req.length} requisitos cumplidos.{falta.length > 0 && ` Faltan: ${falta.map(r => r.descripcion.replace(/\.$/, '')).join('; ')}.`}</p></section>}
      {atras.length > 0 && <section><h2>Actividades atrasadas</h2><p>{atras.map(a => a.titulo).join('; ')}.</p></section>}
      <section><h2>Riesgos</h2><p>{riesgos.length ? riesgos.map(r => `${r.riesgo} (${nombreEstado(r.nivel).toLowerCase()})`).join('; ') + '. ' : sin < d.rie.length ? 'Ninguno tiene nivel medio o alto. ' : ''}{sin > 0 && `${sin} de ${d.rie.length} sin evaluar.`}</p></section>
      {dec.length > 0 && <section><h2>Últimas decisiones del comité</h2><p>{dec.map(x => `${x.titulo} (${fecha(x.fecha)})`).join('; ')}.</p></section>}
    </article></>
}
