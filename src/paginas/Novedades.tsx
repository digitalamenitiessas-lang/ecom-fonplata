import { useState } from 'react'
import { Copy, Plus, Trash2 } from 'lucide-react'
import { fecha, gestiona, hacer, mensajeError, rpc, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Campo, Cargando, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'

export default function Novedades({ yo }: { yo: Perfil }) {
  const ed = gestiona(yo.rol); const { datos: d, error, recargar } = useDatos(async () => ({ c: await tabla('comunicados', 'creado', false), e: yo.rol === 'inscripto' ? [] : await tabla('ediciones') })); const [nuevo, setNuevo] = useState(false); const [aviso, setAviso] = useState(''); const [borrar, setBorrar] = useState<Fila>()
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  const sede = (id: string | null) => id ? 'Inscriptos en ' + (d.e.find(e => e.id === id)?.sede ?? 'su edición') : 'Todos los inscriptos'
  async function copiar(c: Fila) {
    try { const n = (await Promise.all(d!.e.filter(e => !c.edicion_id || e.id === c.edicion_id).map(e => rpc('nomina', { p_edicion: e.id })))).flat() as Fila[]; const m = [...new Set(n.flatMap(p => p.emails ?? []))]; await navigator.clipboard.writeText(m.join('; ')); setAviso(`Se copiaron ${m.length} correos. Péguelos en copia oculta. Hay ${n.filter(p => !p.emails?.length).length} inscripciones sin correo.`) } catch (x) { setAviso(mensajeError(x)) }
  }
  return <><Titulo t="Novedades" acciones={ed && <button className="boton" onClick={() => setNuevo(true)}><Plus size={17} />Publicar novedad</button>}>{yo.rol === 'inscripto' ? 'Avisos del equipo organizador.' : 'Avisos que los inscriptos ven en su portal.'}</Titulo>
    {aviso && <p className="nota" role="status">{aviso}</p>}
    {d.c.map(c => <Panel key={c.id} foco={`novedad:${c.id}`} t={c.titulo} extra={ed && <div className="acciones"><button className="enlace" onClick={() => copiar(c)}><Copy size={15} />Copiar correos</button><button className="icono" aria-label={`Eliminar ${c.titulo}`} onClick={() => setBorrar(c)}><Trash2 size={17} /></button></div>}><p className="texto">{c.cuerpo}</p><p className="nota">{fecha(c.creado)}{yo.rol !== 'inscripto' && `. ${sede(c.edicion_id)}`}</p></Panel>)}
    {!d.c.length && <Panel><Vacio titulo="No hay novedades publicadas" /></Panel>}
    {nuevo && <Modal t="Publicar novedad" cerrar={() => setNuevo(false)}><Formulario boton="Publicar" enviar={async f => { await hacer(sb.from('comunicados').insert({ titulo: f.titulo, cuerpo: f.cuerpo, edicion_id: f.edicion || null })); setNuevo(false); recargar() }}><Campo t="Quiénes la ven"><select name="edicion"><option value="">Todos los inscriptos</option>{d.e.map(e => <option key={e.id} value={e.id}>Inscriptos en {e.sede}</option>)}</select></Campo><Campo t="Título"><input name="titulo" required /></Campo><Campo t="Texto" ayuda="Se publica en el portal. No envía correos."><textarea name="cuerpo" rows={6} required /></Campo></Formulario></Modal>}
    {borrar && <Modal t="Eliminar novedad" cerrar={() => setBorrar(undefined)}><p>Se elimina «{borrar.titulo}» del portal. No se puede deshacer.</p><Formulario boton="Eliminar novedad" enviar={async () => { await hacer(sb.from('comunicados').delete().eq('id', borrar.id)); setBorrar(undefined); recargar() }}>{null}</Formulario></Modal>}</>
}
