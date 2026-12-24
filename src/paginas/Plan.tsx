import { useEffect, useState } from 'react'
import { gestiona, hacer, num, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Cargando, Elegir, Falla, Medidor, Panel, Titulo, nombreEstado } from '../ui'
import { useFoco } from '../foco'
import { FUENTE, Respaldos, VerRespaldos, type Objeto } from '../Respaldos'

export default function Plan({ yo }: { yo: Perfil }) {
  const ed = gestiona(yo.rol); const [comp, setComp] = useState(0); const [abierto, setAbierto] = useState<[Objeto, number, string]>()
  const { datos: d, error, recargar } = useDatos(async () => { const [c, a, p, m, r, e] = await Promise.all(['componentes', 'actividades', 'productos', 'metas', 'riesgos', 'evidencias'].map(t => tabla(t))); return { c, a, p, m, r, e } })
  const focos = useFoco()
  // Filtra por componente solo si no oculta otro elemento pedido.
  useEffect(() => { if (!focos.length) return; const c = focos.filter(f => f.startsWith('componente:')); setComp(c.length === 1 && focos.every(f => f === c[0] || ['cronograma', 'productos', 'metas'].includes(f)) ? +c[0].split(':')[1] : 0) }, [focos])
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  const guardar = async (t: string, id: any, v: Fila) => { await hacer(sb.from(t).update(v).eq('id', id)); recargar() }
  const ver = (x: Fila) => !comp || x.componente_id === comp
  const orden = [...d.a].filter(ver).sort((a, b) => a.componente_id - b.componente_id || +a.id.split('.')[1] - +b.id.split('.')[1])
  return <><Titulo t="Plan de trabajo">Actividades, productos y metas de cada componente. Los meses son indicativos y se cuentan desde el inicio de la ejecución.</Titulo>
    <div className="filtros" role="group" aria-label="Componente"><button aria-pressed={!comp} onClick={() => setComp(0)}>Todos</button>{d.c.map(c => <button key={c.id} aria-pressed={comp === c.id} onClick={() => setComp(c.id)}>{c.id}. {c.nombre}</button>)}</div>
    {comp > 0 && <p className="nota" data-foco={`componente:${comp}`}>{d.c.find(c => c.id === comp)?.objetivo}</p>}
    <Panel foco="cronograma" t="Cronograma"><div className="desliza"><table className="gantt"><thead><tr><th>Actividad</th>{Array.from({ length: 9 }, (_, i) => <th key={i}><abbr title={`Mes ${i + 1}`}>{i + 1}</abbr></th>)}<th>Estado</th></tr></thead>
      <tbody>{orden.map(a => <tr key={a.id} data-foco={`actividad:${a.id}`}><th scope="row"><b>{a.id}</b> {a.titulo}<small>{a.responsable}</small></th>
        {a.mes_inicio > 1 && <td colSpan={a.mes_inicio - 1} />}<td colSpan={a.mes_fin - a.mes_inicio + 1}><i className={a.estado} title={`${a.titulo}: mes ${a.mes_inicio} a ${a.mes_fin}, ${nombreEstado(a.estado).toLowerCase()}`} /></td>{a.mes_fin < 9 && <td colSpan={9 - a.mes_fin} />}
        <td><Elegir editable={ed} etiqueta={`Estado de ${a.id}`} valor={a.estado} opciones={['pendiente', 'en_curso', 'completada', 'demorada']} cambiar={v => guardar('actividades', a.id, { estado: v })} /></td></tr>)}</tbody></table></div></Panel>
    <div className="dos"><Panel foco="productos" t="Productos a entregar"><ul className="lista">{d.p.filter(ver).map(p => <li key={p.id} data-foco={`producto:${p.id}`}><span>{p.titulo}<small>{p.responsable}</small><VerRespaldos lista={d.e} objeto="producto" id={p.id} t={p.titulo} abrir={() => setAbierto(['producto', p.id, p.titulo])} /></span><Elegir editable={ed} etiqueta={`Estado de ${p.titulo}`} valor={p.estado} opciones={['pendiente', 'en_elaboracion', 'en_revision', ...(d.e.some(e => e.objeto === 'producto' && e.objeto_id === p.id && e.estado === 'aprobado') ? ['aprobado'] : [])]} cambiar={v => guardar('productos', p.id, { estado: v })} /></li>)}</ul></Panel>
      <div><Panel foco="metas" t="Metas"><ul className="metas">{d.m.filter(ver).map(m => <li key={m.id} data-foco={`meta:${m.id}`}><span>{m.indicador}<small>Meta: {m.meta}</small><small>{FUENTE[m.fuente]}</small>{m.fuente === 'evidencia' && <VerRespaldos lista={d.e} objeto="meta" id={m.id} t={m.indicador} abrir={() => setAbierto(['meta', m.id, m.indicador])} />}</span>
        <b>{num(m.actual)}<small> de {num(m.objetivo)}</small></b><Medidor v={+m.actual} max={+m.objetivo} etiqueta={m.indicador} /></li>)}</ul></Panel>
        {!comp && <Panel foco="riesgos" t="Riesgos"><ul className="lista">{d.r.map(r => <li key={r.id} data-foco={`riesgo:${r.id}`}><span>{r.riesgo}<small>{r.mitigacion}</small></span><Elegir editable={ed} etiqueta={`Nivel de riesgo: ${r.riesgo}`} valor={r.nivel} opciones={['sin_evaluar', 'bajo', 'medio', 'alto']} cambiar={v => guardar('riesgos', r.id, { nivel: v })} /></li>)}</ul></Panel>}</div></div>
    {abierto && <Respaldos objeto={abierto[0]} id={abierto[1]} t={abierto[2]} lista={d.e} yo={yo} cerrar={() => setAbierto(undefined)} cambio={recargar} />}</>
}
