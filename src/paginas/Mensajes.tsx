import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import { fechaHora, gestiona, hacer, mensajeError, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Campo, Cargando, Falla, Formulario, Modal, Titulo, Vacio } from '../ui'

const CANAL: Record<string, string> = { ecom: 'Interno de ECOM', ialab: 'ECOM e IALAB', fonplata: 'ECOM y FONPLATA', todos: 'ECOM, IALAB y FONPLATA', consulta: 'Consulta de inscripto' }
const PUEDE: Record<string, string[]> = { admin: ['fonplata', 'ialab', 'todos', 'ecom'], ecom: ['fonplata', 'ialab', 'todos', 'ecom'], ialab: ['ialab', 'todos'], fonplata: ['fonplata', 'todos'], inscripto: ['consulta'] }

export default function Mensajes({ yo }: { yo: Perfil }) {
  const insc = yo.rol === 'inscripto'; const { datos, error, recargar } = useDatos(() => tabla('hilos', 'actividad', false), [], 20000)
  const [id, setId] = useState(location.hash.split('/')[1] ?? ''); const [nuevo, setNuevo] = useState(false); const [canal, setCanal] = useState('')
  useEffect(() => { const f = () => setId(location.hash.split('/')[1] ?? ''); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const h = datos.find(x => x.id === id), canales = [...new Set(datos.map(x => x.canal))]; const lista = datos.filter(x => !canal || x.canal === canal)
  return <><Titulo t={insc ? 'Mis consultas' : 'Mensajes'} acciones={<button className="boton" onClick={() => setNuevo(true)}><Plus size={17} />{insc ? 'Hacer una consulta' : 'Nueva conversación'}</button>}>{insc ? 'Le responde el equipo de ECOM e IALAB.' : 'Cada conversación indica quiénes la pueden leer.'}</Titulo>
    {canales.length > 1 && <div className="filtros" role="group" aria-label="Destinatarios"><button aria-pressed={!canal} onClick={() => setCanal('')}>Todas</button>{canales.map(c => <button key={c} aria-pressed={canal === c} onClick={() => setCanal(c)}>{CANAL[c]}</button>)}</div>}
    <div className={'correo ' + (h ? 'abierta' : '')}><ul>{lista.map(x => <li key={x.id}><a href={'#mensajes/' + x.id} aria-current={x.id === id || undefined}><b>{x.asunto}</b><small>{insc ? '' : CANAL[x.canal] + '. '}{x.autor_nombre}</small><time>{fechaHora(x.actividad)}{x.cerrado && ', cerrada'}</time></a></li>)}{!lista.length && <Vacio titulo={insc ? 'No hizo consultas todavía' : 'No hay conversaciones'} />}</ul>
      <section>{h ? <Hilo key={h.id} h={h} yo={yo} recargar={recargar} /> : lista.length > 0 && <Vacio titulo="Elija una conversación" />}</section></div>
    {nuevo && <Modal t={insc ? 'Hacer una consulta' : 'Nueva conversación'} cerrar={() => setNuevo(false)}><Formulario boton="Enviar" enviar={async d => { const r = await hacer(sb.from('hilos').insert({ asunto: d.asunto, canal: d.canal ?? 'consulta' }).select()); await hacer(sb.from('mensajes').insert({ hilo_id: r[0].id, texto: d.texto })); setNuevo(false); recargar(); location.hash = 'mensajes/' + r[0].id }}>
      {!insc && <Campo t="Quiénes participan"><select name="canal">{PUEDE[yo.rol].map(c => <option key={c} value={c}>{CANAL[c]}</option>)}</select></Campo>}<Campo t="Asunto"><input name="asunto" maxLength={150} required /></Campo><Campo t="Mensaje"><textarea name="texto" rows={5} maxLength={5000} required /></Campo></Formulario></Modal>}</>
}
function Hilo({ h, yo, recargar }: { h: Fila; yo: Perfil; recargar: () => void }) {
  const { datos, error, recargar: otra } = useDatos(() => tabla('mensajes', 'creado', true, ['hilo_id', h.id]), [h.id], 10000); const fin = useRef<HTMLDivElement>(null); const [e2, setE2] = useState('')
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }) }, [datos?.length])
  return <><header><a className="icono volver" href="#mensajes" aria-label="Volver a la lista"><ArrowLeft size={18} /></a><div><h2>{h.asunto}</h2><small>{CANAL[h.canal]}</small></div>{gestiona(yo.rol) && <button className="enlace" onClick={() => hacer(sb.from('hilos').update({ cerrado: !h.cerrado }).eq('id', h.id)).then(recargar, x => setE2(mensajeError(x)))}>{h.cerrado ? 'Reabrir' : 'Cerrar conversación'}</button>}</header>
    {(error || e2) && <Falla>{error || e2}</Falla>}<div className="globos" aria-live="polite">{datos?.map(m => <div key={m.id} className={m.autor === yo.id ? 'mio' : ''}><small>{m.autor === yo.id ? 'Usted' : m.autor_nombre}, {fechaHora(m.creado)}</small><p className="texto">{m.texto}</p></div>)}<div ref={fin} /></div>
    {h.cerrado ? <p className="nota">La conversación está cerrada.</p> : <Formulario limpiar boton="Enviar" className="responder" enviar={async d => { await hacer(sb.from('mensajes').insert({ hilo_id: h.id, texto: d.texto })); otra(); recargar() }}><textarea name="texto" rows={2} aria-label="Responder" placeholder="Escriba su respuesta" maxLength={5000} required /></Formulario>}</>
}
