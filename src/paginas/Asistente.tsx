import { useState } from 'react'
import { Copy, ListPlus, SearchCheck } from 'lucide-react'
import { fechaHora, gestiona, hacer, mensajeError, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Campo, Cargando, Falla, Formulario, Panel, Titulo, Vacio } from '../ui'

const TIPOS: Record<string, [string, string]> = { inconsistencia: ['Inconsistencia', 'rojo'], faltante: ['Falta el dato', 'ambar'], a_confirmar: ['A confirmar', 'azul'] }
async function consultar(pregunta = ''): Promise<Fila> {
  const { data, error } = await sb.functions.invoke('asistente', { body: { pregunta } })
  if (error) { const d = await (error as any).context?.json?.().catch(() => null); throw new Error(d?.error || 'No hay conexión con el asistente. Vuelva a intentar.') }
  return data
}

export default function Asistente({ yo }: { yo: Perfil }) {
  const { datos, error, recargar } = useDatos(() => tabla('revisiones', 'creado', false)); const [id, setId] = useState(''); const [va, setVa] = useState(false); const [falla, setFalla] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const pedir = async (p?: string) => { setVa(true); setFalla(''); try { const r = await consultar(p); setId(r.id); recargar() } finally { setVa(false) } }
  const r = datos.find(x => x.id === id) ?? datos[0]
  return <><Titulo t="Asistente" acciones={<button className="boton" disabled={va} onClick={() => pedir().catch(x => setFalla(mensajeError(x)))}><SearchCheck size={17} />{va ? 'Revisando' : 'Revisar el proyecto'}</button>}>Busca contradicciones y datos faltantes, y prepara los pedidos. Verifique cada resultado antes de usarlo.</Titulo>
    {falla && <Falla>{falla}</Falla>}
    <Panel><Formulario limpiar boton="Preguntar" enviar={d => pedir(d.pregunta)}><Campo t="Pregunta sobre el proyecto" ayuda="La IA recibe datos del proyecto y totales de formación. No recibe la nómina: no escriba datos personales."><textarea name="pregunta" rows={2} maxLength={1000} required /></Campo></Formulario></Panel>
    {va && <p className="nota" role="status">La revisión puede demorar uno o dos minutos.</p>}
    {!r ? <Panel><Vacio titulo="Todavía no hay revisiones" /></Panel> : <>
      <Panel t={r.pregunta || 'Revisión del proyecto'} extra={<small>{r.autor_nombre}, {fechaHora(r.creado)}</small>}><p className="texto">{r.resultado.respuesta}</p></Panel>
      {r.resultado.hallazgos.map((h: Fila, i: number) => <Hallazgo key={r.id + i} h={h} ed={gestiona(yo.rol)} />)}
      {datos.length > 1 && <Panel t="Revisiones anteriores"><ul className="lista">{datos.filter(x => x.id !== r.id).map(x => <li key={x.id}><button className="fila" onClick={() => { setId(x.id); scrollTo(0, 0) }}><span>{x.pregunta || 'Revisión del proyecto'}</span><small>{x.autor_nombre}, {fechaHora(x.creado)}</small></button></li>)}</ul></Panel>}</>}</>
}
function Hallazgo({ h, ed }: { h: Fila; ed: boolean }) {
  const [aviso, setAviso] = useState(''); const [creado, setCreado] = useState(false); const [error, setError] = useState(''); const [t, c] = TIPOS[h.tipo] ?? [h.tipo, 'gris']
  const crear = async () => { setCreado(true); setError(''); try { await hacer(sb.from('asuntos').insert({ tipo: h.tipo === 'a_confirmar' ? 'definicion' : 'dato', titulo: h.titulo, detalle: `${h.detalle}\n\nPedido: ${h.pedido}`, responsable: h.pedir_a || 'ECOM' })); setAviso('Agregado a Observaciones, como interno.') } catch (x) { setCreado(false); setError(mensajeError(x)) } }
  return <Panel t={h.titulo} extra={<span className={'estado ' + c}>{t}</span>}><p>{h.detalle}</p>{h.evidencia && <p className="nota">{h.evidencia}</p>}
    {h.pedido && <><h3 className="pedido">Pedido para {h.pedir_a || 'ECOM'}</h3><p className="texto">{h.pedido}</p></>}
    <div className="acciones pedido">{h.pedido && <button className="boton sec" onClick={() => navigator.clipboard.writeText(h.pedido).then(() => setAviso('Pedido copiado.'), () => setError('No se pudo copiar. Seleccione el texto.'))}><Copy size={16} />Copiar pedido</button>}{ed && <button className="boton sec" disabled={creado} onClick={crear}><ListPlus size={16} />Agregar a pendientes</button>}<span role="status">{aviso}</span></div>{error && <Falla>{error}</Falla>}</Panel>
}
