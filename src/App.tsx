import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { BarChart3, Bell, BookOpen, ClipboardList, FileCheck2, FlaskConical, Gavel, Sparkles, FileText, Landmark, LayoutDashboard, ListChecks, LogOut, Megaphone, Menu, MessagesSquare, ScrollText, UserCog, Users } from 'lucide-react'
import { ROLES, sb, tabla, useDatos, type Perfil, type Rol } from './base'
import { Barras, Cargando, Falla } from './ui'
import Chat from './Chat'
import { enfocar, useFoco } from './foco'
import Bienvenida from './Bienvenida'
import { renovar, salir, sinSesion } from './dispositivo'
import { Invitar, VersionNueva } from './Avisos'
import Guia from './Guia'
import Ingreso from './paginas/Ingreso'
import Tablero from './paginas/Tablero'
import Plan from './paginas/Plan'
import Presupuesto from './paginas/Presupuesto'
import Evidencias from './paginas/Evidencias'
import Pilotos from './paginas/Pilotos'
import Decisiones from './paginas/Decisiones'
import Asuntos from './paginas/Asuntos'
import Formacion from './paginas/Formacion'
import Datos from './paginas/Datos'
import Alertas, { useAlertas } from './paginas/Alertas'
import Asistente from './paginas/Asistente'
import Informes from './paginas/Informes'
import Mensajes, { useBandeja } from './paginas/Mensajes'
import Novedades from './paginas/Novedades'
import MiCurso from './paginas/MiCurso'
import Publica, { esPublica } from './paginas/Publica'
import { ClaveNueva, Cuenta, Registro, Usuarios } from './paginas/Administracion'

type Pag = { t: string; i: any; C: (p: { yo: Perfil; cambio?: () => void }) => any; roles: Rol[]; g: string }
const E: Rol[] = ['admin', 'ecom'], T: Rol[] = [...E, 'ialab', 'fonplata']
const PAGINAS: Record<string, Pag> = {
  curso: { t: 'Mi curso', i: BookOpen, C: MiCurso, roles: ['inscripto'], g: '' },
  tablero: { t: 'Tablero', i: LayoutDashboard, C: Tablero, roles: T, g: 'Proyecto' },
  alertas: { t: 'Alertas', i: Bell, C: Alertas, roles: E, g: 'Proyecto' },
  asuntos: { t: 'Observaciones', i: ListChecks, C: Asuntos, roles: T, g: 'Proyecto' },
  datos: { t: 'Datos de ECOM', i: ClipboardList, C: Datos, roles: [...E, 'ialab'], g: 'Proyecto' },
  asistente: { t: 'Asistente', i: Sparkles, C: Asistente, roles: [...E, 'ialab'], g: 'Proyecto' },
  plan: { t: 'Plan de trabajo', i: BarChart3, C: Plan, roles: T, g: 'Proyecto' },
  presupuesto: { t: 'Presupuesto', i: Landmark, C: Presupuesto, roles: T, g: 'Proyecto' },
  evidencias: { t: 'Evidencias', i: FileCheck2, C: Evidencias, roles: T, g: 'Proyecto' },
  pilotos: { t: 'Pilotos', i: FlaskConical, C: Pilotos, roles: T, g: 'Proyecto' },
  decisiones: { t: 'Decisiones', i: Gavel, C: Decisiones, roles: T, g: 'Proyecto' },
  formacion: { t: 'Formación', i: Users, C: Formacion, roles: T, g: 'Proyecto' },
  informes: { t: 'Informes', i: FileText, C: Informes, roles: T, g: 'Comunicación' },
  mensajes: { t: 'Mensajes', i: MessagesSquare, C: Mensajes, roles: [...T, 'inscripto'], g: 'Comunicación' },
  novedades: { t: 'Novedades', i: Megaphone, C: Novedades, roles: [...E, 'ialab', 'inscripto'], g: 'Comunicación' },
  usuarios: { t: 'Usuarios', i: UserCog, C: Usuarios, roles: ['admin'], g: 'Administración' },
  registro: { t: 'Registro', i: ScrollText, C: Registro, roles: ['admin'], g: 'Administración' },
}

export default function App() {
  const [s, setS] = useState<Session | null>(), [h, setH] = useState(location.hash.slice(1))
  useEffect(() => { const f = () => setH(location.hash.slice(1)); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { sb.auth.getSession().then(r => setS(r.data.session)); return sb.auth.onAuthStateChange((_, x) => setS(x)).data.subscription.unsubscribe }, [])
  useEffect(() => { if (s === null) sinSesion() }, [s])
  if (s === undefined) return <Cargando />
  if (esPublica(h)) return <Publica hash={h} conSesion={!!s} />
  return s ? <Dentro key={s.user.id} id={s.user.id} /> : <Ingreso />
}

function Dentro({ id }: { id: string }) {
  const { datos, error, recargar } = useDatos(() => tabla('perfiles', 'id', true, ['id', id]), [id])
  const [hash, setHash] = useState(location.hash.slice(1)); const [menu, setMenu] = useState(false)
  useEffect(() => { const f = () => { setHash(location.hash.slice(1)); setMenu(false); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const alertas = useAlertas(!!datos?.[0]?.activo && !datos[0].clave_provisoria && E.includes(datos[0].rol))
  const habilitado = !!datos?.[0]?.activo && !datos[0].clave_provisoria
  useEffect(() => { if (habilitado) renovar(id) }, [habilitado, id])
  const bandeja = useBandeja(habilitado), pendientes = bandeja.sin_leer.length + bandeja.acciones.length
  const focos = useFoco(), listo = !!datos; useEffect(() => enfocar(focos), [focos, listo])
  if (error) return <div className="centro"><Falla>{error}</Falla><button className="boton" onClick={() => location.reload()}>Reintentar</button></div>
  if (!datos) return <Cargando />
  const yo = datos[0] as Perfil | undefined
  if (!yo?.activo) return <div className="centro tarjeta"><Barras /><h1>Su usuario no está habilitado</h1><p>Pida a la administración de ECOM que lo habilite.</p><button className="boton" onClick={salir}>Salir</button></div>
  if (yo.clave_provisoria) return <div className="centro tarjeta"><Barras /><h1>Elija su contraseña</h1><p>La que usó para entrar es provisoria. Con una propia, solo usted podrá ingresar.</p><ClaveNueva listo={recargar} /><button className="enlace" onClick={salir}>Salir</button></div>
  const mias = Object.entries(PAGINAS).filter(([, p]) => p.roles.includes(yo.rol))
  const clave = hash.split('/')[0]; const actual = clave === 'cuenta' ? 'cuenta' : mias.some(([k]) => k === clave) ? clave : mias[0][0]
  const conChat = [...E, 'ialab'].includes(yo.rol)
  const C = actual === 'cuenta' ? Cuenta : PAGINAS[actual].C
  return <div className="marco">
    <a className="saltar" href="#contenido" onClick={e => { e.preventDefault(); document.getElementById('contenido')?.focus() }}>Ir al contenido</a>
    <aside className={menu ? 'abierto' : ''}>
      <div className="marca"><img src="/logos/ecom-blanco.png" alt="ECOM" /><span>Ecosistema IA Chaco<small>Gestión y seguimiento</small></span>{alertas.cantidad > 0 && <a className="icono campana" href="#alertas" aria-label={`Alertas abiertas: ${alertas.cantidad}`}><Bell size={20} /><b>{alertas.cantidad}</b></a>}<button className="icono menu" aria-label="Menú" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu /></button></div>
      <nav>{mias.map(([k, p], i) => <div key={k}>{p.g && p.g !== mias[i - 1]?.[1].g && <h3>{p.g}</h3>}<a href={'#' + k} aria-current={k === actual ? 'page' : undefined}><p.i size={18} />{p.t}{k === 'alertas' && alertas.cantidad > 0 && <b className="cuenta">{alertas.cantidad}</b>}{k === 'mensajes' && pendientes > 0 && <b className="cuenta" title="Sin leer y acciones pendientes">{pendientes}</b>}</a></div>)}</nav>
      <div className="pie"><a href="#cuenta"><b>{yo.nombre}</b><small>{ROLES[yo.rol]}</small></a><button className="icono" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={salir}><LogOut size={18} /></button></div>
    </aside>
    <main id="contenido" data-seccion={actual} tabIndex={-1}><Bienvenida yo={yo} />{actual !== 'cuenta' && <Invitar yo={yo} />}<C yo={yo} cambio={alertas.recargar} />
      <footer className="socios"><span>Participan</span><img src="/logos/ecom-color.png" alt="ECOM" /><img src="/logos/fonplata.png" alt="FONPLATA, Banco de Desarrollo" /><img src="/logos/ialab.svg" alt="UBA IALAB" /></footer></main>
    {conChat && <Chat secciones={{ ...Object.fromEntries(mias.map(([k, p]) => [k, p.t])), cuenta: 'Mi cuenta', recorrido: 'Recorrido guiado' }} />}
    <VersionNueva />
    <Guia yo={yo} seccion={actual} inicio={mias[0][0]} conChat={conChat} />
  </div>
}
