import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { fecha, gestiona, hacer, mensajeError, num, rpc, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Campo, Cargando, Elegir, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'
import { hoy } from '../Respaldos'

const r1 = (n: any) => n == null ? 'Sin datos' : (Math.round(n * 10) / 10).toLocaleString('es-AR')
const numero = (s: string, t: string) => { const n = Number(s.trim().replace(',', '.')); if (!s.trim() || !(n >= 0)) throw new Error(`Revise el dato: ${t}.`); return n }

export default function Pilotos({ yo }: { yo: Perfil }) {
  const { datos: d, error, recargar } = useDatos(async () => { const [p, x] = await Promise.all([tabla('pilotos'), rpc('resultado_pilotos') as Promise<Fila[]>]); return { p, x } }, [], 60000)
  const [nueva, setNueva] = useState(0); const [id, setId] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  const carga = yo.rol !== 'fonplata', sel = d.x.find(x => x.id === id)
  return <><Titulo t="Pilotos">Compara actuaciones equivalentes con y sin asistencia de IA. La meta es bajar al menos 15% el tiempo, sin perder calidad ni trazabilidad.</Titulo>
    {d.p.map(p => <Panel key={p.id} foco={`piloto:${p.id}`} t={p.titulo} extra={carga && <button className="boton sec" onClick={() => setNueva(p.id)}><Plus size={16} />Agregar experiencia</button>}><p>{p.alcance}</p><p className="nota">{p.limites}</p>
      {d.x.some(x => x.piloto_id === p.id) ? <div className="experiencias">{d.x.filter(x => x.piloto_id === p.id).map(x => <article key={x.id} data-foco={`experiencia:${x.id}`}>
        <div className="panel-t"><h3>{x.contexto}<small>{x.proceso}</small></h3><Elegir editable={gestiona(yo.rol) || (carga && x.estado !== 'evaluada')} etiqueta={`Estado de ${x.contexto}`} valor={x.estado} opciones={['seleccion', 'linea_base', 'implementacion', ...(gestiona(yo.rol) && (x.completa || x.estado === 'evaluada') ? ['evaluada'] : [])]} cambiar={async v => { await hacer(sb.from('experiencias').update({ estado: v }).eq('id', x.id)); recargar() }} /></div>
        <p className="nota">{x.muestra ? `Muestra: ${x.n_base} de ${x.muestra} sin IA y ${x.n_asistido} de ${x.muestra} con IA.` : 'Falta fijar cuántas actuaciones se van a medir.'}</p>
        {x.n_base + x.n_asistido > 0 && <div className="desliza"><table><thead><tr><th>Promedio por actuación</th><th className="n">Sin IA</th><th className="n">Con IA</th></tr></thead><tbody>
          <tr><td>Tiempo neto (minutos)</td><td className="n">{r1(x.min_base)}</td><td className="n">{r1(x.min_asistido)}</td></tr><tr><td>Revisión humana (minutos)</td><td className="n" /><td className="n">{r1(x.min_revision)}</td></tr>
          <tr><td>Calidad (0 a 100)</td><td className="n">{r1(x.cal_base)}</td><td className="n">{r1(x.cal_asistido)}</td></tr><tr><td>Resultados con fuente (%)</td><td className="n">{r1(x.fue_base)}</td><td className="n">{r1(x.fue_asistido)}</td></tr></tbody></table></div>}
        {x.reduccion != null && <p className="veredicto"><b>{x.reduccion >= 0 ? `${r1(x.reduccion)}% menos de tiempo` : `${r1(-x.reduccion)}% más de tiempo`}.</b> {!x.completa ? 'Resultado parcial: falta completar la muestra.' : x.mejora ? 'Cumple la mejora comprometida.' : 'No cumple la mejora comprometida.'}</p>}
        {carga && <button className="enlace" onClick={() => setId(x.id)}>Mediciones y datos</button>}</article>)}</div> : <Vacio titulo="Todavía no hay experiencias cargadas" />}</Panel>)}
    {!d.p.length && <Vacio titulo="No hay pilotos cargados" />}
    {nueva > 0 && <Modal t="Agregar experiencia" cerrar={() => setNueva(0)}><Formulario boton="Agregar" enviar={async v => { await hacer(sb.from('experiencias').insert({ piloto_id: nueva, contexto: v.contexto.trim(), proceso: v.proceso.trim(), responsable: v.responsable.trim(), muestra: v.muestra ? +v.muestra : null })); setNueva(0); recargar() }}><Datos /></Formulario></Modal>}
    {sel && <Detalle x={sel} yo={yo} cerrar={() => setId('')} cambio={recargar} />}</>
}
const Datos = ({ x }: { x?: Fila }) => <><Campo t="Organismo o área"><input name="contexto" defaultValue={x?.contexto} required /></Campo><Campo t="Proceso"><input name="proceso" defaultValue={x?.proceso} placeholder="Rendiciones, compras, expedientes" required /></Campo>
  <div className="par"><Campo t="Responsable del organismo"><input name="responsable" defaultValue={x?.responsable} /></Campo><Campo t="Actuaciones a medir" ayuda="Sin IA, y la misma cantidad con IA."><input name="muestra" type="number" min={2} max={5000} defaultValue={x?.muestra ?? ''} /></Campo></div></>
function Detalle({ x, yo, cerrar, cambio }: { x: Fila; yo: Perfil; cerrar: () => void; cambio: () => void }) {
  const m = useDatos(() => tabla('mediciones', 'creado', false, ['experiencia_id', x.id]), [x.id]); const [momento, setMomento] = useState(x.n_base >= (x.muestra ?? Infinity) ? 'asistido' : 'base'); const [falla, setFalla] = useState('')
  const abierta = x.estado !== 'evaluada', listo = () => { m.recargar(); cambio() }
  return <Modal t={x.contexto} cerrar={cerrar} ancho>
    {!abierta ? <p>La experiencia está evaluada y sus mediciones quedaron cerradas.</p> : <><Formulario boton="Guardar datos" enviar={async v => { await hacer(sb.from('experiencias').update({ contexto: v.contexto.trim(), proceso: v.proceso.trim(), responsable: v.responsable.trim(), muestra: v.muestra ? +v.muestra : null }).eq('id', x.id)); cambio() }}><Datos x={x} /></Formulario>
      <h3>Agregar medición</h3><Formulario limpiar boton="Agregar medición" enviar={async v => { const minutos = numero(v.minutos, 'tiempo'), revision = momento === 'asistido' ? numero(v.revision, 'revisión') : 0, calidad = numero(v.calidad, 'calidad')
        if (!minutos) throw new Error('El tiempo tiene que ser mayor que cero.'); if (revision > minutos) throw new Error('La revisión forma parte del tiempo total: no puede ser mayor.'); if (calidad > 100) throw new Error('La calidad va de 0 a 100.')
        await hacer(sb.from('mediciones').insert({ experiencia_id: x.id, momento, fecha: v.fecha, minutos, revision, calidad, con_fuente: v.fuente === 'on', referencia: v.referencia.trim() })); listo() }}>
        <div className="par"><Campo t="Actuación"><select value={momento} onChange={e => setMomento(e.target.value)}><option value="base">Sin IA (línea de base)</option><option value="asistido">Con asistencia de IA</option></select></Campo><Campo t="Fecha"><input name="fecha" type="date" defaultValue={hoy()} max={hoy()} required /></Campo></div>
        <div className="par"><Campo t="Tiempo total (minutos)" ayuda={momento === 'asistido' ? 'Incluya la revisión humana.' : undefined}><input name="minutos" inputMode="decimal" required /></Campo>{momento === 'asistido' && <Campo t="De ese total, revisión humana"><input name="revision" inputMode="decimal" required /></Campo>}</div>
        <div className="par"><Campo t="Calidad según la rúbrica (0 a 100)"><input name="calidad" inputMode="decimal" required /></Campo><Campo t="Referencia" ayuda="Número de actuación, sin nombres."><input name="referencia" maxLength={120} /></Campo></div>
        <label className="tilde"><input type="checkbox" name="fuente" />El resultado indica sus fuentes</label></Formulario></>}
    <h3>Mediciones cargadas</h3>{falla && <Falla>{falla}</Falla>}{m.error && <Falla>{m.error}</Falla>}
    {m.datos?.length ? <div className="desliza"><table><thead><tr><th>Fecha</th><th>Actuación</th><th className="n">Minutos</th><th className="n">Calidad</th><th>Fuente</th>{abierta && <th><span className="oculto">Quitar</span></th>}</tr></thead><tbody>{m.datos.map(f => <tr key={f.id}><td>{fecha(f.fecha)}<small>{f.referencia}</small></td><td>{f.momento === 'base' ? 'Sin IA' : 'Con IA'}</td><td className="n">{num(f.minutos)}</td><td className="n">{num(f.calidad)}</td><td>{f.con_fuente ? 'Sí' : 'No'}</td>
      {abierta && <td>{(gestiona(yo.rol) || f.autor === yo.id) && <button className="icono" aria-label={`Quitar la medición del ${fecha(f.fecha)}`} onClick={() => hacer(sb.from('mediciones').delete().eq('id', f.id)).then(() => { setFalla(''); listo() }, e => setFalla(mensajeError(e)))}><Trash2 size={17} /></button>}</td>}</tr>)}</tbody></table></div> : <p className="nota">Todavía no hay mediciones.</p>}</Modal>
}
