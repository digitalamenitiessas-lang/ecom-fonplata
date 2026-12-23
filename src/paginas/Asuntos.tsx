import { useState } from 'react'
import { EyeOff, Plus } from 'lucide-react'
import { fecha, fechaHora, gestiona, hacer, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Campo, Cargando, Elegir, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'

const TIPOS: Record<string, string> = { observacion: 'Observaciones de FONPLATA', consulta: 'Consultas para FONPLATA', definicion: 'Definiciones a tomar', dato: 'Datos por reunir' }
const ESTADOS = ['pendiente', 'en_preparacion', 'respondido', 'cerrado']

export default function Asuntos({ yo }: { yo: Perfil }) {
  const { datos, error, recargar } = useDatos(() => tabla('asuntos', 'orden')); const [id, setId] = useState(''); const [nuevo, setNuevo] = useState(false)
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const ed = gestiona(yo.rol), sel = datos.find(a => a.id === id)
  return <><Titulo t="Observaciones" acciones={ed && <button className="boton" onClick={() => setNuevo(true)}><Plus size={17} />Agregar</button>}>{yo.rol === 'fonplata' ? 'Estado y respuesta de cada observación planteada por el Banco.' : 'Lo que falta responder, consultar o definir para avanzar con FONPLATA.'}</Titulo>
    {Object.entries(TIPOS).map(([t, n]) => { const f = datos.filter(a => a.tipo === t); return f.length > 0 && <Panel key={t} t={n}><ul className="lista grande">{f.map(a => <li key={a.id} data-foco={`observacion:${a.id}`}>
      <button className="fila" onClick={() => setId(a.id)}><span>{a.titulo}{!a.visible_fonplata && <EyeOff size={14} aria-label="Interno, no visible para FONPLATA" />}</span><small>{a.detalle}</small><small><b>{a.responsable}</b>{a.vence && `, vence ${fecha(a.vence)}`}</small></button>
      <Elegir editable={ed} etiqueta={`Estado de ${a.titulo}`} valor={a.estado} opciones={ESTADOS} cambiar={async v => { await hacer(sb.from('asuntos').update({ estado: v }).eq('id', a.id)); recargar() }} /></li>)}</ul></Panel> })}
    {!datos.length && <Vacio titulo="No hay observaciones cargadas" />}
    {sel && <Detalle a={sel} yo={yo} cerrar={() => setId('')} recargar={recargar} />}
    {nuevo && <Modal t="Agregar" cerrar={() => setNuevo(false)}><Formulario boton="Agregar" enviar={async d => { await hacer(sb.from('asuntos').insert({ tipo: d.tipo, titulo: d.titulo, detalle: d.detalle, responsable: d.responsable, vence: d.vence || null })); setNuevo(false); recargar() }}>
      <Campo t="Tipo"><select name="tipo">{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo><Campo t="Título"><input name="titulo" required /></Campo><Campo t="Detalle"><textarea name="detalle" rows={3} /></Campo>
      <Campo t="Responsable"><input name="responsable" defaultValue="ECOM" required /></Campo><Campo t="Vence" ayuda="Se crea como interno. Puede mostrarlo a FONPLATA después."><input name="vence" type="date" /></Campo></Formulario></Modal>}</>
}
function Detalle({ a, yo, cerrar, recargar }: { a: Fila; yo: Perfil; cerrar: () => void; recargar: () => void }) {
  const ed = gestiona(yo.rol), interno = yo.rol !== 'fonplata'
  const notas = useDatos(() => interno ? tabla('asunto_notas', 'creado', true, ['asunto_id', a.id]) : Promise.resolve([]), [a.id])
  return <Modal t={a.titulo} cerrar={cerrar} ancho><p>{a.detalle}</p>
    {ed ? <Formulario boton="Guardar" enviar={async d => { await hacer(sb.from('asuntos').update({ respuesta: d.respuesta, responsable: d.responsable, vence: d.vence || null, visible_fonplata: d.visible === 'on' }).eq('id', a.id)); recargar(); cerrar() }}>
      <Campo t="Respuesta" ayuda={a.visible_fonplata ? 'FONPLATA lee este texto apenas lo guarda.' : undefined}><textarea name="respuesta" rows={6} defaultValue={a.respuesta} /></Campo>
      <div className="par"><Campo t="Responsable"><input name="responsable" defaultValue={a.responsable} required /></Campo><Campo t="Vence"><input name="vence" type="date" defaultValue={a.vence ?? ''} /></Campo></div>
      <label className="tilde"><input name="visible" type="checkbox" defaultChecked={a.visible_fonplata} />Visible para FONPLATA</label></Formulario>
      : <><h3>Respuesta</h3><p className="texto">{a.respuesta || 'Todavía sin respuesta.'}</p></>}
    {interno && <><h3>Notas internas de ECOM e IALAB</h3>{notas.error && <Falla>{notas.error}</Falla>}<ul className="notas">{notas.datos?.map(n => <li key={n.id}><small>{n.autor_nombre}, {fechaHora(n.creado)}</small><p className="texto">{n.texto}</p></li>)}</ul>
      <Formulario limpiar boton="Agregar nota" enviar={async d => { await hacer(sb.from('asunto_notas').insert({ asunto_id: a.id, texto: d.texto })); notas.recargar() }}><Campo t="Nueva nota"><textarea name="texto" rows={2} required /></Campo></Formulario></>}</Modal>
}
