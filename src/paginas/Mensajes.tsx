import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ListTodo, Plus, UserPlus } from 'lucide-react'
import { ROLES, fecha, fechaHora, gestiona, hacer, mensajeError, rpc, sb, tabla, useDatos, type Fila, type Perfil, type Rol } from '../base'
import { Campo, Cargando, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'

const CANAL: Record<string, string> = { personas: 'Personas elegidas', ecom: 'Interno de ECOM', ialab: 'ECOM e IALAB', fonplata: 'ECOM y FONPLATA', todos: 'ECOM, IALAB y FONPLATA', consulta: 'Consulta de inscripto' }
const PUEDE: Record<string, string[]> = { admin: ['personas', 'fonplata', 'ialab', 'todos', 'ecom'], ecom: ['personas', 'fonplata', 'ialab', 'todos', 'ecom'], ialab: ['personas', 'ialab', 'todos'], fonplata: ['personas', 'fonplata', 'todos'] }
type Persona = { id: string; nombre: string; rol: Rol }
type Bandeja = { sin_leer: string[]; acciones: Fila[] }

/** Mensajes sin leer y acciones a cargo de quien está usando la plataforma. */
export function useBandeja(activo: boolean) {
  const { datos, recargar } = useDatos<Bandeja>(async () => activo ? await rpc('mi_bandeja') as Bandeja : { sin_leer: [], acciones: [] }, [activo], 30000)
  useEffect(() => { addEventListener('bandeja', recargar); return () => removeEventListener('bandeja', recargar) }, [recargar])
  return datos ?? { sin_leer: [], acciones: [] }
}
const cambio = () => dispatchEvent(new Event('bandeja'))
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
const Plazo = ({ v }: { v: string | null }) => v ? <span className={v < hoy() ? 'plazo vencido' : 'plazo'}>{v < hoy() ? 'Venció el' : v === hoy() ? 'Vence hoy,' : 'Vence el'} {fecha(v)}</span> : <span className="plazo">Sin plazo</span>

export default function Mensajes({ yo }: { yo: Perfil }) {
  const insc = yo.rol === 'inscripto'; const { datos, error, recargar } = useDatos(() => tabla('hilos', 'actividad', false), [], 20000), bandeja = useBandeja(true)
  const [id, setId] = useState(location.hash.split('/')[1] ?? ''); const [nuevo, setNuevo] = useState(false); const [canal, setCanal] = useState('')
  useEffect(() => { const f = () => setId(location.hash.split('/')[1] ?? ''); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const h = datos.find(x => x.id === id), canales = [...new Set(datos.map(x => x.canal))]; const lista = datos.filter(x => !canal || x.canal === canal)
  return <><Titulo t={insc ? 'Mis consultas' : 'Mensajes'} acciones={<button className="boton" onClick={() => setNuevo(true)}><Plus size={17} />{insc ? 'Hacer una consulta' : 'Nueva conversación'}</button>}>{insc ? 'Le responde el equipo de ECOM e IALAB.' : 'Cada conversación indica quiénes la pueden leer.'}</Titulo>
    {!!bandeja.acciones.length && <div className={h ? 'mias oculta' : 'mias'}><Panel t="Mis acciones pendientes" foco="acciones"><ul>{bandeja.acciones.map(a => <li key={a.id}><a href={`#mensajes/${a.hilo_id}`}><b>{a.texto}</b><small>{a.autor_nombre} en «{a.asunto}»</small></a><Plazo v={a.vence} /></li>)}</ul></Panel></div>}
    {canales.length > 1 && <div className="filtros" role="group" aria-label="Destinatarios"><button aria-pressed={!canal} onClick={() => setCanal('')}>Todas</button>{canales.map(c => <button key={c} aria-pressed={canal === c} onClick={() => setCanal(c)}>{CANAL[c]}</button>)}</div>}
    <div className={'correo ' + (h ? 'abierta' : '')}><ul>{lista.map(x => { const sin = x.id !== id && bandeja.sin_leer.includes(x.id); return <li key={x.id}><a href={'#mensajes/' + x.id} className={sin ? 'sin-leer' : ''} aria-current={x.id === id || undefined}><b>{x.asunto}{sin && <i className="punto-nuevo" role="img" aria-label="Sin leer" />}</b><small>{insc ? '' : CANAL[x.canal] + '. '}{x.autor_nombre}</small><time>{fechaHora(x.actividad)}{x.cerrado && ', cerrada'}</time></a></li> })}{!lista.length && <Vacio titulo={insc ? 'No hizo consultas todavía' : 'No hay conversaciones'} />}</ul>
      <section>{h ? <Hilo key={h.id} h={h} yo={yo} recargar={recargar} /> : lista.length > 0 && <Vacio titulo="Elija una conversación" />}</section></div>
    {nuevo && <Nueva yo={yo} cerrar={() => setNuevo(false)} lista={x => { setNuevo(false); recargar(); location.hash = 'mensajes/' + x }} />}</>
}

function Nueva({ yo, cerrar, lista }: { yo: Perfil; cerrar: () => void; lista: (id: string) => void }) {
  const insc = yo.rol === 'inscripto'; const [canal, setCanal] = useState(insc ? 'consulta' : 'personas'); const [elegidas, setElegidas] = useState<string[]>([])
  return <Modal t={insc ? 'Hacer una consulta' : 'Nueva conversación'} cerrar={cerrar}><Formulario boton="Enviar" enviar={async d => {
    if (canal === 'personas') { if (!elegidas.length) throw new Error('Elija al menos una persona.'); return lista(await rpc('nueva_cadena', { p_asunto: d.asunto, p_personas: elegidas, p_texto: d.texto })) }
    const r = await hacer(sb.from('hilos').insert({ asunto: d.asunto, canal }).select()); await hacer(sb.from('mensajes').insert({ hilo_id: r[0].id, texto: d.texto })); lista(r[0].id)
  }}>
    {!insc && <Campo t="Quiénes participan" ayuda={canal === 'personas' ? 'La leen solo las personas que elija.' : 'La leen todos los usuarios de esas instituciones.'}><select value={canal} onChange={e => setCanal(e.target.value)}>{PUEDE[yo.rol].map(c => <option key={c} value={c}>{CANAL[c]}</option>)}</select></Campo>}
    {canal === 'personas' && <Elegir yo={yo} elegidas={elegidas} cambiar={setElegidas} />}
    <Campo t="Asunto"><input name="asunto" maxLength={150} required /></Campo><Campo t="Mensaje"><textarea name="texto" rows={5} maxLength={5000} required /></Campo></Formulario></Modal>
}
function Elegir({ yo, elegidas, cambiar, sin = [] }: { yo: Perfil; elegidas: string[]; cambiar: (x: string[]) => void; sin?: string[] }) {
  const { datos, error } = useDatos(async () => (await rpc('directorio') as Persona[]).filter(p => p.id !== yo.id && !sin.includes(p.id))); const [busca, setBusca] = useState('')
  if (error) return <Falla>{error}</Falla>
  const ver = datos?.filter(p => `${p.nombre} ${ROLES[p.rol]}`.toLowerCase().includes(busca.trim().toLowerCase()) || elegidas.includes(p.id))
  return <fieldset className="personas"><legend>Personas</legend>{(datos?.length ?? 0) > 8 && <input type="search" aria-label="Buscar persona" placeholder="Buscar" value={busca} onChange={e => setBusca(e.target.value)} />}
    <div>{ver?.map(p => <label key={p.id} className="tilde"><input type="checkbox" checked={elegidas.includes(p.id)} onChange={e => cambiar(e.target.checked ? [...elegidas, p.id] : elegidas.filter(x => x !== p.id))} /><span>{p.nombre}<small>{ROLES[p.rol]}</small></span></label>)}{datos && !ver?.length && <p>{datos.length ? 'Nadie coincide con esa búsqueda.' : 'No hay otras personas para elegir.'}</p>}</div></fieldset>
}

function Hilo({ h, yo, recargar }: { h: Fila; yo: Perfil; recargar: () => void }) {
  const insc = yo.rol === 'inscripto'
  const { datos: d, error, recargar: otra } = useDatos(async () => { const [m, a, p] = await Promise.all([tabla('mensajes', 'creado', true, ['hilo_id', h.id]), insc ? [] : tabla('hilo_acciones', 'creado', true, ['hilo_id', h.id]), insc ? [] : rpc('lectores_hilo', { p_hilo: h.id }) as Promise<Persona[]>]); return { m, a, p } }, [h.id], 10000)
  const [todo, setTodo] = useState(false), [e2, setE2] = useState(''), [abre, setAbre] = useState<'' | 'accion' | 'sumar'>(''), [marca, setMarca] = useState<Fila>(), [elegidas, setElegidas] = useState<string[]>([])
  const cadena = [...(d?.m ?? []).map(x => ({ ...x, clase: 'm' }) as Fila), ...(d?.a ?? []).map(x => ({ ...x, clase: 'a' }) as Fila)].sort((x, y) => x.creado.localeCompare(y.creado)), largo = cadena.length
  useEffect(() => { if (largo) { rpc('ver_hilo', { p_hilo: h.id }).then(cambio, () => {}); const c = document.querySelector('.cadena'); if (c) c.scrollTop = c.scrollHeight } }, [largo, h.id])
  const listo = () => { otra(); recargar(); cambio(); setAbre(''); setMarca(undefined); setElegidas([]) }
  const faltan = todo ? 0 : Math.max(0, largo - 8), cierra = h.canal === 'personas' ? h.autor === yo.id : gestiona(yo.rol), pendientes = d?.a.filter(a => !a.hecha).length ?? 0
  return <><header><a className="icono volver" href="#mensajes" aria-label="Volver a la lista"><ArrowLeft size={18} /></a><div><h2>{h.asunto}</h2><small>{h.canal === 'personas' ? d?.p.map(p => p.id === yo.id ? 'Usted' : p.nombre).join(', ') : CANAL[h.canal]}{pendientes > 0 && `. ${pendientes === 1 ? '1 acción pendiente' : pendientes + ' acciones pendientes'}`}</small></div>
      {cierra && <button className="enlace" onClick={() => hacer(sb.from('hilos').update({ cerrado: !h.cerrado }).eq('id', h.id)).then(recargar, x => setE2(mensajeError(x)))}>{h.cerrado ? 'Reabrir' : 'Cerrar conversación'}</button>}</header>
    {(error || e2) && <Falla>{error || e2}</Falla>}
    <div className="cadena" aria-live="polite">{faltan > 0 && <button className="enlace" onClick={() => setTodo(true)}>Ver {faltan === 1 ? 'el mensaje anterior' : `los ${faltan} anteriores`}</button>}
      {cadena.slice(faltan).map(x => x.clase === 'm'
        ? <article key={x.id} className={x.autor === yo.id ? 'mio' : ''}><div><b>{x.autor === yo.id ? 'Usted' : x.autor_nombre}</b><time>{fechaHora(x.creado)}</time></div><p className="texto">{x.texto}</p></article>
        : <article key={x.id} className={'accion ' + (x.hecha ? 'hecha' : '')} data-foco={`accion:${x.id}`}><div><b>{x.hecha ? <Check size={16} aria-hidden /> : <ListTodo size={16} aria-hidden />}{x.hecha ? 'Acción cumplida' : 'Acción pendiente'}</b><time>{fechaHora(x.creado)}</time></div><p className="texto">{x.texto}</p>
          <p className="nota">A cargo de {x.responsable === yo.id ? 'usted' : x.responsable_nombre}. {x.autor === yo.id ? 'La pidió usted' : `La pidió ${x.autor_nombre}`}. {x.hecha ? `La marcó ${x.hecha_por}, ${fechaHora(x.hecha)}.` : <Plazo v={x.vence} />}</p>{x.resultado && <p className="texto resultado">{x.resultado}</p>}
          {[x.autor, x.responsable].includes(yo.id) && (x.hecha ? <button className="enlace" onClick={() => rpc('marcar_accion', { p_id: x.id, p_hecha: false }).then(listo, z => setE2(mensajeError(z)))}>Reabrir acción</button> : <button className="boton sec" onClick={() => setMarca(x)}><Check size={17} />Marcar como hecha</button>)}</article>)}</div>
    {h.cerrado ? <p className="nota">La conversación está cerrada.</p> : <><Formulario limpiar boton="Enviar" className="responder" enviar={async f => { await hacer(sb.from('mensajes').insert({ hilo_id: h.id, texto: f.texto })); otra(); recargar() }}><textarea name="texto" rows={2} aria-label="Responder" placeholder="Escriba su respuesta" maxLength={5000} required /></Formulario>
      {!insc && <div className="mas"><button className="enlace" onClick={() => setAbre('accion')}><ListTodo size={16} />Pedir una acción</button>{h.canal === 'personas' && <button className="enlace" onClick={() => setAbre('sumar')}><UserPlus size={16} />Sumar personas</button>}</div>}</>}
    {abre === 'accion' && <Modal t="Pedir una acción" cerrar={() => setAbre('')}><Formulario boton="Pedir acción" enviar={async f => { await rpc('pedir_accion', { p_hilo: h.id, p_texto: f.texto, p_responsable: f.responsable, ...(f.vence ? { p_vence: f.vence } : {}) }); listo() }}>
      <Campo t="Qué hay que hacer"><textarea name="texto" rows={3} maxLength={1000} required /></Campo><Campo t="Quién se encarga" ayuda="Recibe un aviso y la ve en sus acciones pendientes."><select name="responsable" required defaultValue=""><option value="" disabled>Elija una persona</option>{d?.p.map(p => <option key={p.id} value={p.id}>{p.id === yo.id ? 'Yo' : `${p.nombre}, ${ROLES[p.rol]}`}</option>)}</select></Campo><Campo t="Para cuándo" ayuda="Opcional. Con fecha, le recordamos el plazo."><input name="vence" type="date" min={hoy()} /></Campo></Formulario></Modal>}
    {abre === 'sumar' && <Modal t="Sumar personas" cerrar={() => setAbre('')}><p>Van a poder leer toda la conversación, también lo anterior.</p><Formulario boton="Sumar" enviar={async () => { if (!elegidas.length) throw new Error('Elija al menos una persona.'); await rpc('sumar_personas', { p_hilo: h.id, p_personas: elegidas }); listo() }}><Elegir yo={yo} elegidas={elegidas} cambiar={setElegidas} sin={d?.p.map(p => p.id)} /></Formulario></Modal>}
    {marca && <Modal t="Marcar como hecha" cerrar={() => setMarca(undefined)}><p>{marca.texto}</p><Formulario boton="Marcar como hecha" enviar={async f => { await rpc('marcar_accion', { p_id: marca.id, p_hecha: true, p_resultado: f.resultado }); listo() }}><Campo t="Qué se hizo" ayuda="Opcional. Queda escrito en la conversación."><textarea name="resultado" rows={3} maxLength={2000} /></Campo></Formulario></Modal>}</>
}
