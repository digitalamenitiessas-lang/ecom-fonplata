import { useState } from 'react'
import { Plus } from 'lucide-react'
import { ROLES, fechaHora, hacer, mensajeError, sb, tabla, useDatos, type Perfil, type Rol } from '../base'
import { Campo, Cargando, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'

const DA: Record<string, string> = { admin: 'Todo, incluidos usuarios y registro.', ecom: 'Edita el proyecto y ve los datos de los inscriptos.', ialab: 'Lee el proyecto, ve la nómina sin DNI ni contacto y prepara informes para ECOM.', fonplata: 'Ve avance, presupuesto, resúmenes e informes presentados, sin datos personales.' }

export function Usuarios({ yo }: { yo: Perfil }) {
  const { datos: d, error, recargar } = useDatos(async () => ({ p: await tabla('perfiles', 'nombre') as Perfil[], i: await tabla('invitaciones', 'creado', false) })); const [nuevo, setNuevo] = useState(false); const [rol, setRol] = useState('ecom'); const [e2, setE2] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  const cambiar = (id: string, v: object) => hacer(sb.from('perfiles').update(v).eq('id', id)).then(() => { setE2(''); recargar() }, x => setE2(mensajeError(x)))
  const esperan = d.i.filter(i => !d.p.some(p => p.email === i.email))
  return <><Titulo t="Usuarios" acciones={<button className="boton" onClick={() => setNuevo(true)}><Plus size={17} />Habilitar persona</button>}>Solo entra quien está habilitado acá o figura como inscripto a un curso.</Titulo>{e2 && <Falla>{e2}</Falla>}
    <Panel t="Con acceso"><div className="desliza"><table><thead><tr><th>Persona</th><th>Rol</th><th>Acceso</th></tr></thead><tbody>{d.p.map(p => <tr key={p.id}><td><b>{p.nombre}</b><small>{p.email}</small></td><td><select aria-label={`Rol de ${p.nombre}`} value={p.rol} disabled={p.id === yo.id} onChange={x => cambiar(p.id, { rol: x.target.value })}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td><td><label className="tilde"><input type="checkbox" checked={p.activo} disabled={p.id === yo.id} onChange={x => cambiar(p.id, { activo: x.target.checked })} />Activo</label></td></tr>)}</tbody></table></div></Panel>
    <Panel t="Habilitados que todavía no ingresaron">{esperan.length ? <ul className="lista">{esperan.map(i => <li key={i.email}><span>{i.nombre || i.email}<small>{i.email}, {ROLES[i.rol as Rol]}</small></span><button className="enlace" onClick={() => hacer(sb.from('invitaciones').delete().eq('email', i.email)).then(recargar, x => setE2(mensajeError(x)))}>Quitar</button></li>)}</ul> : <Vacio titulo="No hay ingresos pendientes" />}</Panel>
    {nuevo && <Modal t="Habilitar persona" cerrar={() => setNuevo(false)}><Formulario boton="Habilitar" enviar={async f => { await hacer(sb.from('invitaciones').insert({ email: f.email.trim().toLowerCase(), nombre: f.nombre, rol })); setNuevo(false); recargar() }}><Campo t="Nombre"><input name="nombre" required /></Campo><Campo t="Correo"><input name="email" type="email" required /></Campo><Campo t="Rol" ayuda={DA[rol]}><select value={rol} onChange={x => setRol(x.target.value)}>{Object.keys(DA).map(k => <option key={k} value={k}>{ROLES[k as Rol]}</option>)}</select></Campo><p className="nota">Avísele que entre con ese correo desde «Es mi primer ingreso».</p></Formulario></Modal>}</>
}
const ACC: Record<string, string> = { insert: 'Agregó', update: 'Modificó', delete: 'Eliminó' }
export function Registro() {
  const { datos, error } = useDatos(async () => { const { data, error } = await sb.from('auditoria').select('*').order('id', { ascending: false }).limit(300); if (error) throw error; return data })
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  return <><Titulo t="Registro">Últimos 300 cambios hechos en la plataforma.</Titulo><Panel>{datos.length ? <div className="desliza"><table><thead><tr><th>Momento</th><th>Persona</th><th>Acción</th><th>Registro</th></tr></thead><tbody>{datos.map(a => <tr key={a.id}><td>{fechaHora(a.momento)}</td><td>{a.usuario}</td><td>{ACC[a.accion]} en {a.tabla.replace('_', ' ')}</td><td><small>{a.registro}</small></td></tr>)}</tbody></table></div> : <Vacio titulo="Todavía no hay cambios registrados" />}</Panel></>
}
export function Cuenta({ yo }: { yo: Perfil }) {
  const [ok, setOk] = useState(false)
  return <><Titulo t="Mi cuenta">{yo.email}, {ROLES[yo.rol]}</Titulo><Panel t="Contraseña"><Formulario limpiar boton="Guardar contraseña" enviar={async d => { setOk(false); if (d.a !== d.b) throw new Error('Las contraseñas no coinciden.'); await hacer(sb.auth.updateUser({ password: d.a })); setOk(true) }}><Campo t="Contraseña nueva" ayuda="Al menos 10 caracteres."><input name="a" type="password" minLength={10} autoComplete="new-password" required /></Campo><Campo t="Repetir contraseña"><input name="b" type="password" autoComplete="new-password" required /></Campo></Formulario>{ok && <p role="status">La contraseña quedó guardada.</p>}</Panel></>
}
