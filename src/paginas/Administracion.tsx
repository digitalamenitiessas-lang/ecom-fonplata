import { useState } from 'react'
import { Copy, KeyRound, Plus } from 'lucide-react'
import { EstaApp } from '../Avisos'
import { ROLES, fechaHora, hacer, mensajeError, rpc, sb, tabla, useDatos, usuarios, type Fila, type Perfil, type Rol } from '../base'
import { Campo, Clave, Cargando, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'

const DA: Record<Rol, string> = { admin: 'Todo, incluidos usuarios y registro.', ecom: 'Edita el proyecto y ve los datos de los inscriptos.', ialab: 'Lee el proyecto, ve la nómina sin DNI ni contacto y prepara informes para ECOM.', fonplata: 'Ve avance, presupuesto, resúmenes e informes presentados, sin datos personales.', inscripto: 'Ve solo su asistencia, las novedades y sus consultas.' }
const llano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
type Datos = { nombre: string; usuario: string; clave: string }

export function Usuarios({ yo }: { yo: Perfil }) {
  const { datos, error, recargar } = useDatos(() => tabla('perfiles', 'nombre') as Promise<Perfil[]>)
  const { datos: ingresos } = useDatos(() => rpc('ultimos_ingresos') as Promise<Record<string, string>>)
  const [nuevo, setNuevo] = useState(false); const [entrega, setEntrega] = useState<Datos>(); const [reset, setReset] = useState<Perfil>(); const [busca, setBusca] = useState(''); const [falla, setFalla] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const cambiar = (id: string, v: object) => hacer(sb.from('perfiles').update(v).eq('id', id)).then(() => { setFalla(''); recargar() }, x => setFalla(mensajeError(x)))
  const ver = datos.filter(p => llano(`${p.nombre} ${p.usuario ?? p.email} ${ROLES[p.rol]}`).includes(llano(busca.trim())))
  return <><Titulo t="Usuarios" acciones={<button className="boton" onClick={() => setNuevo(true)}><Plus size={17} />Crear usuario</button>}>Solo entra quien tiene un usuario activo. El último ingreso muestra quiénes la usan.</Titulo>{falla && <Falla>{falla}</Falla>}
    <Panel><Campo t="Buscar"><input type="search" value={busca} onChange={x => setBusca(x.target.value)} /></Campo>
      {ver.length ? <div className="desliza"><table className="tarjetas"><thead><tr><th>Persona</th><th>Rol</th><th>Acceso</th><th>Contraseña</th></tr></thead><tbody>{ver.map(p => <tr key={p.id}><td><b>{p.nombre}</b><small>{p.usuario ?? p.email}</small>{ingresos && <small>{ingresos[p.id] ? `Último ingreso: ${fechaHora(ingresos[p.id])}` : 'Todavía no ingresó'}</small>}</td>
        <td>{p.rol === 'inscripto' ? ROLES.inscripto : <select aria-label={`Rol de ${p.nombre}`} value={p.rol} disabled={p.id === yo.id} onChange={x => cambiar(p.id, { rol: x.target.value })}>{Object.entries(ROLES).filter(([k]) => k !== 'inscripto').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</td>
        <td><label className="tilde"><input type="checkbox" checked={p.activo} disabled={p.id === yo.id} onChange={x => cambiar(p.id, { activo: x.target.checked })} />Activo</label></td>
        <td>{p.id === yo.id ? <a className="enlace" href="#cuenta">Mi cuenta</a> : <button className="enlace" onClick={() => setReset(p)}><KeyRound size={15} /> Restablecer</button>}{p.clave_provisoria && <small>Provisoria, sin cambiar</small>}</td></tr>)}</tbody></table></div> : <Vacio titulo="No hay usuarios con ese dato" />}</Panel>
    {nuevo && <Nuevo ocupadas={datos} cerrar={() => setNuevo(false)} listo={d => { setNuevo(false); setEntrega(d); recargar() }} />}
    {reset && <Modal t="Restablecer contraseña" cerrar={() => setReset(undefined)}><p>Se cierran las sesiones de {reset.nombre} y su contraseña actual deja de servir.</p><Formulario boton="Restablecer" enviar={async () => { const r = await usuarios({ accion: 'restablecer', id: reset.id }); setEntrega({ nombre: reset.nombre, usuario: reset.usuario ?? reset.email, clave: r.clave }); setReset(undefined); recargar() }}>{null}</Formulario></Modal>}
    {entrega && <Entrega d={entrega} cerrar={() => setEntrega(undefined)} />}</>
}

function Nuevo({ ocupadas, cerrar, listo }: { ocupadas: Perfil[]; cerrar: () => void; listo: (d: Datos) => void }) {
  const [rol, setRol] = useState<Rol>('ecom'); const [persona, setPersona] = useState<Fila>(); const [busca, setBusca] = useState('')
  const { datos: gente, error } = useDatos(async () => rol === 'inscripto' ? tabla('personas', 'nombre') : [], [rol])
  const b = llano(busca.trim()), dni = b.replace(/\D/g, '')
  const con = new Set(ocupadas.map(p => p.persona_id)); const halladas = b.length < 3 ? [] : (gente ?? []).filter(p => llano(p.nombre).includes(b) || (dni.length > 2 && p.dni?.includes(dni))).slice(0, 8)
  const deInscripto = rol === 'inscripto'
  return <Modal t="Crear usuario" cerrar={cerrar}><Formulario boton="Crear usuario" enviar={async f => {
    if (deInscripto && !persona) throw new Error('Busque y elija a la persona inscripta.')
    const nombre = deInscripto ? persona!.nombre : f.nombre.trim(); const r = await usuarios({ accion: 'crear', nombre, usuario: f.usuario, rol, persona: persona?.id })
    listo({ nombre, usuario: r.usuario!, clave: r.clave })
  }}>
    <Campo t="Rol" ayuda={DA[rol]}><select value={rol} onChange={x => { setRol(x.target.value as Rol); setPersona(undefined) }}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
    {!deInscripto && <Campo t="Nombre y apellido"><input name="nombre" maxLength={120} required /></Campo>}
    {deInscripto && (persona ? <p><b>{persona.nombre}</b> <button type="button" className="enlace" onClick={() => setPersona(undefined)}>Elegir otra</button></p> : <>
      <Campo t="Persona inscripta" ayuda="Escriba al menos 3 letras del nombre o números del DNI."><input type="search" value={busca} onChange={x => setBusca(x.target.value)} /></Campo>{error && <Falla>{error}</Falla>}
      {halladas.length > 0 && <ul className="lista">{halladas.map(p => <li key={p.id}><span>{p.nombre}<small>{p.dni ? `DNI ${p.dni}` : 'Sin DNI'}</small></span>{con.has(p.id) ? <small>Ya tiene usuario</small> : <button type="button" className="enlace" onClick={() => setPersona(p)}>Elegir</button>}</li>)}</ul>}
      {gente && b.length > 2 && !halladas.length && <p className="nota">Nadie coincide con esa búsqueda.</p>}</>)}
    {(!deInscripto || persona) && <Campo t="Usuario" ayuda={deInscripto ? 'Conviene usar el DNI.' : 'Un correo o un nombre corto, por ejemplo mrossi.'}><input key={persona?.id ?? ''} name="usuario" defaultValue={persona?.dni ?? persona?.emails?.[0] ?? ''} autoCapitalize="none" autoComplete="off" spellCheck={false} required /></Campo>}
  </Formulario></Modal>
}

function Entrega({ d, cerrar }: { d: Datos; cerrar: () => void }) {
  const [ok, setOk] = useState(''); const t = `Plataforma Ecosistema IA Chaco\n${location.origin}\nUsuario: ${d.usuario}\nContraseña provisoria: ${d.clave}\nAl entrar le va a pedir que elija una propia.`
  return <Modal t="Datos de acceso" cerrar={cerrar}><p>Entréguelos a {d.nombre}. La contraseña no se vuelve a mostrar.</p><pre className="entrega">{t}</pre>
    <button className="boton" onClick={() => navigator.clipboard.writeText(t).then(() => setOk('Copiado.'), () => setOk('No se pudo copiar. Seleccione el texto y cópielo.'))}><Copy size={17} />Copiar</button>{ok && <p role="status">{ok}</p>}</Modal>
}
const ACC: Record<string, string> = { insert: 'Agregó', update: 'Modificó', delete: 'Eliminó', clave: 'Restableció la contraseña' }
export function Registro() {
  const { datos, error } = useDatos(async () => { const { data, error } = await sb.from('auditoria').select('*').order('id', { ascending: false }).limit(300); if (error) throw error; return data })
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  return <><Titulo t="Registro">Últimos 300 cambios hechos en la plataforma.</Titulo><Panel>{datos.length ? <div className="desliza"><table><thead><tr><th>Momento</th><th>Persona</th><th>Acción</th><th>Registro</th></tr></thead><tbody>{datos.map(a => <tr key={a.id}><td>{fechaHora(a.momento)}</td><td>{a.usuario}</td><td>{ACC[a.accion]} en {a.tabla.replaceAll('_', ' ')}</td><td><small>{a.registro}</small></td></tr>)}</tbody></table></div> : <Vacio titulo="Todavía no hay cambios registrados" />}</Panel></>
}
export function ClaveNueva({ listo }: { listo: () => void }) {
  return <Formulario limpiar boton="Guardar contraseña" enviar={async d => { if (d.a !== d.b) throw new Error('Las contraseñas no coinciden.'); await hacer(sb.auth.updateUser({ password: d.a })); listo() }}><Clave t="Contraseña nueva" ayuda="Al menos 10 caracteres." name="a" minLength={10} autoComplete="new-password" required /><Clave t="Repetir contraseña" name="b" autoComplete="new-password" required /></Formulario>
}
export function Cuenta({ yo }: { yo: Perfil }) {
  const [ok, setOk] = useState(false)
  return <><Titulo t="Mi cuenta">{yo.usuario ?? yo.email}, {ROLES[yo.rol]}</Titulo><Panel t="Contraseña" foco="clave"><ClaveNueva listo={() => setOk(true)} />{ok && <p role="status">La contraseña quedó guardada.</p>}</Panel><EstaApp yo={yo} /></>
}
