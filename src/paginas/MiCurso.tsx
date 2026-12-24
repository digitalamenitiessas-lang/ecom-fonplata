import { useState } from 'react'
import { Download } from 'lucide-react'
import { fecha, mensajeError, rpc, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Cargando, Estado, Falla, Panel, Titulo, Vacio } from '../ui'

/** Descarga el PDF y muestra la espera y el error en el lugar. */
export function BajarCertificado({ args, t = 'Descargar', clase = 'enlace' }: { args: { p_edicion?: string; p_id?: string }; t?: string; clase?: string }) {
  const [va, setVa] = useState(false), [falla, setFalla] = useState('')
  const bajar = () => { setVa(true); setFalla(''); import('../certificado').then(m => m.bajarCertificados(args)).catch(e => setFalla(mensajeError(e))).finally(() => setVa(false)) }
  return <><button className={clase} disabled={va} aria-busy={va} onClick={bajar}><Download size={16} aria-hidden />{va ? 'Preparando' : t}</button>{falla && <Falla>{falla}</Falla>}</>
}

export default function MiCurso({ yo }: { yo: Perfil }) {
  const { datos: d, error } = useDatos(async () => ({ p: await rpc('mi_participacion') as Fila[], n: await tabla('comunicados', 'creado', false) }))
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  return <><Titulo t="Mi curso">{yo.nombre}</Titulo>
    {d.p.map(e => { const min = Math.ceil(e.umbral * e.fechas.length - 1e-9); return <Panel key={e.sede} t={`${e.edicion}, ${e.sede}`} extra={<Estado e={e.estado} />}>{e.fechas.length ? <><ul className="encuentros">{e.fechas.map((f: string, i: number) => { const si = e.sesiones.includes(i + 1), paso = f <= new Date().toLocaleDateString('sv'); return <li key={f} className={si ? 'si' : ''}><i /><b>{fecha(f)}</b><small>{si ? 'Presente' : paso ? 'Sin registro' : 'Próximo'}</small></li> })}</ul>
      <p>{e.sesiones.length >= min ? `Asistió a ${e.sesiones.length} de ${e.fechas.length} encuentros y alcanza la asistencia mínima.` : `Asistió a ${e.sesiones.length} de ${e.fechas.length} encuentros. La asistencia mínima es de ${min}.`}</p>{e.evaluacion != null && <p>Nota de la evaluación: {e.evaluacion}.</p>}{e.certificado && <p><b>Certificado {e.certificado}</b>, emitido el {fecha(e.certificado_fecha)}. <BajarCertificado args={{ p_id: e.inscripcion }} t="Descargar certificado" clase="boton sec" /></p>}<p className="nota">Si un registro no es correcto, avise desde <a href="#mensajes">Mensajes</a>.</p></> : <p>Está inscripto. Las fechas se publican cuando estén confirmadas.</p>}</Panel> })}
    {!d.p.length && <Panel><Vacio titulo="No pudimos vincular su correo con una inscripción">Escriba al equipo desde <a href="#mensajes">Mensajes</a> con su nombre y DNI.</Vacio></Panel>}
    <Panel t="Últimas novedades">{d.n.length ? <ul className="lista">{d.n.slice(0, 3).map(n => <li key={n.id}><a href="#novedades">{n.titulo}</a><time>{fecha(n.creado)}</time></li>)}</ul> : <Vacio titulo="No hay novedades publicadas" />}</Panel></>
}
