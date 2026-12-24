import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { fecha, rpc, tabla, useDatos, type Perfil } from './base'
import { Barras } from './ui'

/** Marca que la persona acaba de escribir su contraseña, para saludarla una sola vez. */
export const recien = (si: boolean) => si ? sessionStorage.setItem('recien', '1') : sessionStorage.removeItem('recien')
const AUSENCIA = 8 * 3600e3

const momento = () => { const h = new Date().getHours(); return h >= 6 && h < 13 ? 'Buenos días' : h >= 13 && h < 20 ? 'Buenas tardes' : 'Buenas noches' }

export default function Bienvenida({ yo }: { yo: Perfil }) {
  const llave = 'visto:' + yo.id
  const [previo] = useState(() => localStorage.getItem(llave))
  const [ver, setVer] = useState(() => !!sessionStorage.getItem('recien') || (!!previo && Date.now() - Date.parse(previo) > AUSENCIA))
  useEffect(() => {
    recien(false)
    const anotar = () => localStorage.setItem(llave, new Date().toISOString()), cerrar = () => setVer(false)
    anotar()
    const t = setInterval(() => { if (!document.hidden) anotar() }, 60000)
    addEventListener('hashchange', cerrar)
    return () => { clearInterval(t); removeEventListener('hashchange', cerrar) }
  }, [llave])
  // La primera vez no hay con qué comparar: recibe el recorrido (Guia.tsx).
  return ver && previo ? <Saludo yo={yo} previo={previo} cerrar={() => setVer(false)} /> : null
}

function Saludo({ yo, previo, cerrar }: { yo: Perfil; previo: string; cerrar: () => void }) {
  const inscripto = yo.rol === 'inscripto'
  const { datos: l, error } = useDatos(async () => {
    const [bandeja, hilos, informes, avisos, asuntos] = await Promise.all([rpc('mi_bandeja'), tabla('hilos'), inscripto ? [] : tabla('informes'), inscripto ? tabla('comunicados') : [], inscripto ? [] : tabla('asuntos')])
    const desde = Date.parse(previo), nuevo = (f?: string | null) => !!f && Date.parse(f) > desde
    const cuenta: [number, string, string, string][] = [
      [hilos.filter(h => nuevo(h.actividad)).length, 'conversación con actividad', 'conversaciones con actividad', 'mensajes'],
      [bandeja.acciones.length, 'acción a su cargo', 'acciones a su cargo', 'mensajes'],
      [informes.filter(i => i.estado === 'presentado' && nuevo(i.presentado)).length, 'informe presentado', 'informes presentados', 'informes'],
      [avisos.filter(a => nuevo(a.creado)).length, 'novedad publicada', 'novedades publicadas', 'novedades'],
      [asuntos.filter(a => ['pendiente', 'en_preparacion'].includes(a.estado)).length, 'tema por resolver', 'temas por resolver', 'asuntos'],
    ]
    return { hay: cuenta.filter(c => c[0]), nuevos: [cuenta[0], cuenta[2], cuenta[3]].some(c => c[0]) }
  })
  return <section className="saludo" aria-label="Saludo"><Barras /><div><h2>{momento()}, {yo.nombre}</h2>
    {!l && !error && <p>Buscando novedades.</p>}{l && <p>{l.nuevos ? `Esto cambió desde su última visita, el ${fecha(previo)}.` : 'No hay novedades desde su última visita.'}</p>}{error && <p>No pudimos cargar las novedades.</p>}
    {!!l?.hay.length && <ul>{l.hay.map(([n, uno, varios, k]) => <li key={uno}><a href={'#' + k}><b>{n}</b>{n === 1 ? uno : varios}</a></li>)}</ul>}</div>
    <button className="icono" aria-label="Cerrar saludo" onClick={cerrar}><X size={19} /></button></section>
}
