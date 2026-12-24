import { useState } from 'react'
import { EyeOff, Plus } from 'lucide-react'
import { fecha, gestiona, hacer, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Campo, Cargando, Estado, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'
import { hoy } from '../Respaldos'
import { Abrir, conDocumento, Documento, quitar } from '../Archivo'

const TIPOS: Record<string, string> = { designacion: 'Designación', proceso: 'Selección de procesos', hito: 'Hito o producto', datos: 'Reglas de datos', alcance: 'Cambio de alcance', contratacion: 'Contratación', resultado: 'Resultados' }
const valores = (v: Record<string, string>) => ({ fecha: v.fecha, tipo: v.tipo, titulo: v.titulo.trim(), detalle: v.detalle.trim(), participantes: v.participantes.trim(), responsable: v.responsable.trim(), vence: v.vence || null, visible_fonplata: v.visible === 'on' })
/** Una decisión lleva el acta como archivo o como enlace, no las dos. Sin cambios, conserva la que tenía. */
const acta = (doc: { enlace?: string | null; archivo?: string }) => doc.archivo ? { acta: null, acta_archivo: doc.archivo } : doc.enlace ? { acta: doc.enlace, acta_archivo: null } : doc.enlace === null ? { acta: null } : {}

export default function Decisiones({ yo }: { yo: Perfil }) {
  const { datos, error, recargar } = useDatos(() => tabla('decisiones', 'numero', false)); const [id, setId] = useState(''); const [nueva, setNueva] = useState(false)
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const ed = gestiona(yo.rol), sel = datos.find(x => x.id === id)
  return <><Titulo t="Decisiones" acciones={ed && <button className="boton" onClick={() => setNueva(true)}><Plus size={17} />Registrar decisión</button>}>Registro del comité de dirección. Una decisión tomada lleva su acta y no se modifica.</Titulo>
    <Panel foco="lista">{datos.length ? <ul className="lista grande">{datos.map(x => <li key={x.id} data-foco={`decision:${x.id}`}><button className="fila" onClick={() => setId(x.id)}><span>{x.numero}. {x.titulo}{!x.visible_fonplata && <EyeOff size={14} aria-label="Interna, no visible para FONPLATA" />}</span><small>{TIPOS[x.tipo]}, {fecha(x.fecha)}. <b>{x.responsable}</b>{x.vence && (x.cumplida ? ', cumplida' : `, vence ${fecha(x.vence)}`)}</small></button><Estado e={x.estado} /></li>)}</ul> : <Vacio titulo="Todavía no hay decisiones registradas" />}</Panel>
    {nueva && <Modal t="Registrar decisión" cerrar={() => setNueva(false)} ancho><Formulario boton="Guardar como propuesta" enviar={async v => { await conDocumento(v, doc => hacer(sb.from('decisiones').insert({ ...valores(v), ...acta(doc) }))); setNueva(false); recargar() }}><Datos /></Formulario></Modal>}
    {sel && <Detalle x={sel} ed={ed} cerrar={() => setId('')} recargar={recargar} />}</>
}
const Datos = ({ x }: { x?: Fila }) => <><Campo t="Qué se decide"><input name="titulo" defaultValue={x?.titulo} required /></Campo><Campo t="Fundamento y alcance"><textarea name="detalle" rows={4} defaultValue={x?.detalle} /></Campo>
  <div className="par"><Campo t="Tipo"><select name="tipo" defaultValue={x?.tipo}>{Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo><Campo t="Fecha de la reunión"><input name="fecha" type="date" defaultValue={x?.fecha ?? hoy()} required /></Campo></div>
  <Campo t="Participantes"><input name="participantes" defaultValue={x?.participantes} /></Campo><Documento t="Acta" ayuda="Hace falta para aprobarla o rechazarla." enlace={x?.acta} archivo={x?.acta_archivo} />
  <div className="par"><Campo t="Responsable de cumplirla"><input name="responsable" defaultValue={x?.responsable ?? 'ECOM'} required /></Campo><Campo t="Plazo"><input name="vence" type="date" defaultValue={x?.vence ?? ''} /></Campo></div>
  <label className="tilde"><input type="checkbox" name="visible" defaultChecked={x?.visible_fonplata} />Visible para FONPLATA cuando se apruebe</label></>
function Detalle({ x, ed, cerrar, recargar }: { x: Fila; ed: boolean; cerrar: () => void; recargar: () => void }) {
  const [cierra, setCierra] = useState(''); const guardar = async (v: Fila) => { await hacer(sb.from('decisiones').update(v).eq('id', x.id)); recargar(); cerrar() }
  if (ed && x.estado === 'propuesta') return <Modal t={`Decisión ${x.numero}`} cerrar={cerrar} ancho><Formulario boton="Guardar" espera="Guardando" enviar={v => conDocumento(v, async doc => { const a = acta(doc); await guardar({ ...valores(v), ...a, ...(v.cierre ? { estado: v.cierre } : {}) }); if ('acta_archivo' in a) await quitar(x.acta_archivo) })}><Datos x={x} />
    <Campo t="Resultado" ayuda={cierra ? 'Después de aprobarla o rechazarla no se puede modificar.' : undefined}><select name="cierre" defaultValue="" onChange={e => setCierra(e.target.value)}><option value="">Sigue como propuesta</option><option value="aprobada">Aprobada</option><option value="rechazada">Rechazada</option></select></Campo></Formulario></Modal>
  return <Modal t={`${x.numero}. ${x.titulo}`} cerrar={cerrar} ancho><p className="texto">{x.detalle || 'Sin detalle.'}</p><p className="nota">{TIPOS[x.tipo]}, {fecha(x.fecha)}. Responsable: {x.responsable}.{x.vence && ` Plazo: ${fecha(x.vence)}.`}</p>{x.participantes && <p>Participantes: {x.participantes}</p>}
    {(x.acta || x.acta_archivo) && <p><Abrir enlace={x.acta} archivo={x.acta_archivo}>Abrir el acta</Abrir></p>}
    {ed && <Formulario boton="Guardar" enviar={v => guardar({ cumplida: v.cumplida === 'on', visible_fonplata: v.visible === 'on' })}><label className="tilde"><input type="checkbox" name="cumplida" defaultChecked={x.cumplida} />Ya se cumplió</label><label className="tilde"><input type="checkbox" name="visible" defaultChecked={x.visible_fonplata} />Visible para FONPLATA</label></Formulario>}</Modal>
}
