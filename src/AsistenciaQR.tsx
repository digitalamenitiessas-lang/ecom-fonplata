import { useEffect, useState } from 'react'
import { fecha, hacer, mensajeError, num, sb, type Edicion } from './base'
import { Campo, Cargando, Falla, Formulario, Modal } from './ui'
import { Qr, SITIO } from './qr'

type Registro = { codigo: string | null; cierra: string; presentes: number; compartidos: number }
export default function AsistenciaQR({ e, cerrar }: { e: Edicion; cerrar: () => void }) {
  const hoy = new Date().toLocaleDateString('sv'), pasados = e.sesiones.map((f, i) => ({ f, n: i + 1 })).filter(x => x.f <= hoy), [id, setId] = useState(''), [sesion, setSesion] = useState(0)
  const deHoy = pasados.find(x => x.f === hoy)
  if (id) return <Proyectar id={id} e={e} f={e.sesiones[sesion - 1]} cerrar={cerrar} />
  return <Modal t="Asistencia con QR" cerrar={cerrar}>{!pasados.length ? <p>{e.sesiones.length ? `El primer encuentro es el ${fecha(e.sesiones[0])}. El QR se puede abrir desde ese día.` : 'Primero agregue la fecha del encuentro.'}</p> : <>
    <p>Muestre el código en la pantalla del aula. Cada persona lo escanea con la cámara de su teléfono y escribe su DNI. No necesita usuario.</p>
    <Formulario boton="Mostrar el código" enviar={async d => { const r = await hacer(sb.rpc('abrir_asistencia', { p_edicion: e.id, p_sesion: +d.sesion, p_minutos: +d.minutos })); setSesion(+d.sesion); setId(r) }}>
      <Campo t="Encuentro" ayuda={deHoy ? undefined : 'Hoy no hay encuentro cargado. Revise que elige la fecha correcta.'}><select name="sesion" defaultValue={(deHoy ?? pasados.at(-1)!).n}>{[...pasados].reverse().map(x => <option key={x.n} value={x.n}>{fecha(x.f)}{x.f === hoy ? ' (hoy)' : ''}</option>)}</select></Campo>
      <Campo t="Se cierra solo en"><select name="minutos" defaultValue="30"><option value="15">15 minutos</option><option value="30">30 minutos</option><option value="60">1 hora</option><option value="120">2 horas</option></select></Campo></Formulario></>}</Modal>
}

function Proyectar({ id, e, f, cerrar }: { id: string; e: Edicion; f: string; cerrar: () => void }) {
  const [r, setR] = useState<Registro>(), [falla, setFalla] = useState('')
  useEffect(() => {
    let vivo = true
    const ir = () => hacer(sb.rpc('codigo_asistencia', { p_id: id })).then(x => { if (vivo) { setR(x); setFalla('') } }, x => { if (vivo) { setFalla(mensajeError(x)) } })
    ir(); const t = setInterval(ir, 5000)
    // Mantiene encendida la pantalla del proyector, si el equipo lo permite.
    let luz: any; (navigator as any).wakeLock?.request('screen').then((x: any) => { if (vivo) luz = x; else x.release() }, () => {})
    return () => { vivo = false; clearInterval(t); luz?.release() }
  }, [id])
  const terminar = () => hacer(sb.rpc('cerrar_asistencia', { p_id: id })).then(cerrar, x => setFalla(mensajeError(x)))
  return <Modal t={`Asistencia del ${fecha(f)}`} cerrar={cerrar} ancho><div className="proyectar"><p><b>{e.nombre}, {e.sede}</b></p>
    {!r ? !falla && <Cargando /> : r.codigo && Date.parse(r.cierra) > Date.now() ? <><Qr texto={`${SITIO}/#asistir/${r.codigo}`} t="Código para registrar la asistencia" /><p>Apunte la cámara del teléfono al código y escriba su DNI.</p></> : <p>El registro está cerrado.</p>}
    {falla && <Falla>{falla} El código puede estar vencido.</Falla>}
    {r && <p className="presentes" role="status"><b>{num(r.presentes)}</b> de {num(e.personas)} personas presentes</p>}
    {r && r.compartidos > 0 && <p className="nota">Teléfonos que registraron a más de una persona: {r.compartidos}.</p>}
    {r?.codigo && <><p className="nota">El código cambia cada 30 segundos. El registro se cierra a las {new Date(r.cierra).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })}, aunque cierre esta ventana.</p><button className="boton sec" onClick={terminar}>Cerrar el registro ahora</button></>}</div></Modal>
}
