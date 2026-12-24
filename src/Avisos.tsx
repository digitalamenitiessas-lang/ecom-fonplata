import { useState } from 'react'
import { BellRing, Download, Share, X } from 'lucide-react'
import { fecha, hacer, mensajeError, rpc, sb, tabla, useDatos, type Perfil, type Rol } from './base'
import { Falla, Panel } from './ui'
import { activar, admite, desactivar, esIOS, instalada, instalar, useAvisos, useOferta, useVersion } from './dispositivo'

const E: Rol[] = ['admin', 'ecom'], EI: Rol[] = [...E, 'ialab'], T: Rol[] = [...EI, 'fonplata']
const TIPOS: { k: string; t: string; d: string; roles: Rol[] }[] = [
  { k: 'mensajes', t: 'Mensajes', d: 'Mensajes nuevos en sus conversaciones.', roles: [...T, 'inscripto'] },
  { k: 'acciones', t: 'Acciones', d: 'Lo que le piden, sus plazos y lo que otros cumplen.', roles: T },
  { k: 'novedades', t: 'Novedades', d: 'Avisos del equipo organizador.', roles: ['inscripto'] },
  { k: 'informes', t: 'Informes', d: 'Informes presentados y respuestas a los suyos.', roles: T },
  { k: 'respaldos', t: 'Respaldos', d: 'Respaldos para revisar y el resultado de los suyos.', roles: EI },
  { k: 'alertas', t: 'Alertas', d: 'Vencimientos y problemas importantes.', roles: E },
]
const PasosIOS = () => <ol className="numerada"><li>Abra esta página en Safari.</li><li>Toque Compartir <Share size={16} aria-hidden /> y elija «Agregar a inicio».</li><li>Abra la aplicación desde el ícono nuevo e ingrese con su usuario.</li></ol>

export function EstaApp({ yo }: { yo: Perfil }) {
  const oferta = useOferta(), { activo, mirar } = useAvisos(yo.id); const [va, setVa] = useState(false), [falla, setFalla] = useState(''), [ok, setOk] = useState('')
  const { datos: d, error, recargar } = useDatos(async () => { const [disp, aj] = await Promise.all([tabla('dispositivos', 'visto', false), tabla('avisos_ajustes', 'usuario')]); return { disp, callados: (aj[0]?.silenciados ?? []) as string[] } }, [activo])
  const hago = async (f: () => Promise<unknown>, bien = '') => { setVa(true); setFalla(''); setOk(''); try { await f(); setOk(bien) } catch (x) { setFalla(mensajeError(x)) } finally { setVa(false); mirar(); recargar() } }
  const faltaInstalar = esIOS && !instalada(), bloqueado = admite && Notification.permission === 'denied'
  const cambiar = (k: string, si: boolean) => hago(() => rpc('guardar_avisos', { p_silenciados: si ? d!.callados.filter(x => x !== k) : [...d!.callados, k] }))
  return <>
    <Panel t="Aplicación" foco="aplicacion">
      {instalada() ? <p>Está usando la aplicación instalada.</p>
        : faltaInstalar ? <><p>En iPhone y iPad, los avisos funcionan solo con la aplicación instalada.</p><PasosIOS /></>
        : oferta ? <><p>Se abre desde su propio ícono, sin pasar por el navegador.</p><button className="boton" onClick={() => instalar()}><Download size={17} />Instalar aplicación</button></>
        : <p>Para instalarla, abra el menú del navegador y elija «Instalar» o «Agregar a la pantalla principal». Si no aparece, puede que ya esté instalada.</p>}
    </Panel>
    <Panel t="Avisos" foco="avisos">
      {(faltaInstalar ? <p>Instale primero la aplicación y actívelos desde ahí.</p> : !admite ? <p>Este navegador no admite avisos. Pruebe con Chrome, Edge o Firefox actualizados.</p>
        : bloqueado ? <p>El navegador tiene bloqueados los avisos de este sitio. Permítalos en la configuración del sitio y vuelva a abrir esta página.</p>
        : activo ? <><p>Este dispositivo recibe avisos, aunque la aplicación esté cerrada.</p><div className="acciones"><button className="boton sec" disabled={va} onClick={() => hago(() => rpc('probar_avisos'), 'Enviado. Tiene que aparecer en unos segundos.')}>Enviar uno de prueba</button><button className="enlace" disabled={va} onClick={() => hago(() => desactivar(yo.id))}>Desactivar en este dispositivo</button></div></>
        : <><p>Reciba un aviso cuando algo necesite su atención. No muestran el texto de los mensajes.</p><button className="boton" disabled={va || activo === undefined} aria-busy={va} onClick={() => hago(() => activar(yo.id))}><BellRing size={17} />{va ? 'Un momento' : 'Activar avisos'}</button></>)}
      {ok && <p role="status">{ok}</p>}{(falla || error) && <Falla>{falla || error}</Falla>}
      {!!d?.disp.length && <><fieldset className="tipos"><legend>Qué quiere recibir</legend>{TIPOS.filter(x => x.roles.includes(yo.rol)).map(x => <label key={x.k} className="tilde"><input type="checkbox" checked={!d.callados.includes(x.k)} disabled={va} onChange={e => cambiar(x.k, e.target.checked)} /><span>{x.t}<small>{x.d}</small></span></label>)}</fieldset>
        <h3>Dispositivos con avisos</h3><ul className="dispositivos">{d.disp.map(x => <li key={x.id}><span>{x.nombre || 'Dispositivo'}<small>Desde el {fecha(x.creado)}</small></span><button className="enlace" disabled={va} aria-label={`Quitar ${x.nombre}`} onClick={() => hago(() => hacer(sb.from('dispositivos').delete().eq('id', x.id)))}>Quitar</button></li>)}</ul></>}
    </Panel></>
}

/** Invitación única por persona y dispositivo. */
export function Invitar({ yo }: { yo: Perfil }) {
  const llave = 'invitar:' + yo.id, { activo } = useAvisos(yo.id); const [ver, setVer] = useState(() => !localStorage.getItem(llave))
  const puede = admite ? Notification.permission !== 'denied' : esIOS && !instalada()
  if (!ver || !puede || activo !== false) return null
  const cerrar = () => { localStorage.setItem(llave, '1'); setVer(false) }
  return <section className="saludo invitar" aria-label="Avisos en este dispositivo"><BellRing size={22} aria-hidden /><div><h2>Reciba avisos en este dispositivo</h2><p>Le avisamos cuando haya un mensaje, un informe o algo para resolver.</p><ul><li><a href="#cuenta/avisos" onClick={cerrar}>Activar avisos</a></li></ul></div>
    <button className="icono" aria-label="Ahora no" onClick={cerrar}><X size={19} /></button></section>
}
export const VersionNueva = () => useVersion() ? <div className="version" role="status"><span>Hay una versión nueva.</span><button className="enlace" onClick={() => location.reload()}>Actualizar</button></div> : null
