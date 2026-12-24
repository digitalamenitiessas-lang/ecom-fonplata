import { useState } from 'react'
import { ArrowRight, Check, Copy, RefreshCw } from 'lucide-react'
import { fechaHora, hacer, mensajeError, rpc, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Cargando, Falla, Panel, Titulo, Vacio } from '../ui'

const abierta = (a: Fila) => !a.resuelta && !a.descartada
/** Cantidad de alertas abiertas. Se actualiza sola y al descartar una. */
export function useAlertas(activo: boolean) {
  const { datos, recargar } = useDatos(async () => activo ? (await tabla('alertas', 'creado', false)).filter(abierta).length : 0, [activo], 60000)
  return { cantidad: datos ?? 0, recargar }
}
const IA: Record<string, string> = { lista: 'La IA revisó el proyecto', sin_cambios: 'Sin cambios desde la revisión anterior de la IA', error: 'La IA no pudo revisar el proyecto', pendiente: 'La IA está revisando el proyecto', en_curso: 'La IA está revisando el proyecto' }

export default function Alertas({ cambio }: { yo: Perfil; cambio?: () => void }) {
  const { datos: d, error, recargar } = useDatos(async () => { const [a, e] = await Promise.all([tabla('alertas', 'creado', false), rpc('estado_alertas') as Promise<Fila | null>]); return { a, e } }, [], 60000)
  const [va, setVa] = useState(false); const [falla, setFalla] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  const hacerlo = (p: () => Promise<unknown>) => { setVa(true); setFalla(''); p().then(() => { recargar(); cambio?.() }).catch(x => setFalla(mensajeError(x))).finally(() => setVa(false)) }
  const ab = d.a.filter(abierta).sort((x, y) => (x.nivel === y.nivel ? 0 : x.nivel === 'alta' ? -1 : 1)), cerradas = d.a.filter(a => !abierta(a)).slice(0, 10)
  return <><Titulo t="Alertas" acciones={<button className="boton sec" disabled={va} onClick={() => hacerlo(() => hacer(sb.rpc('actualizar_alertas')))}><RefreshCw size={16} />Actualizar</button>}>Todos los días se revisan vencimientos, datos faltantes y contradicciones. Las que señala la IA hay que verificarlas.</Titulo>
    {falla && <Falla>{falla}</Falla>}
    {d.e && <p className="nota revision">{IA[d.e.estado]}, {fechaHora(d.e.fecha)}.{d.e.detalle && ` ${d.e.detalle}`}</p>}
    {!ab.length && <Panel><Vacio titulo="No hay alertas abiertas" /></Panel>}
    {ab.map(a => <Panel key={a.id} foco={`alerta:${a.id}`} t={a.titulo} extra={<span className={'estado ' + (a.nivel === 'alta' ? 'rojo' : 'ambar')}>{a.nivel === 'alta' ? 'Urgente' : 'Para revisar'}</span>}>
      {a.detalle && <p className="texto">{a.detalle}</p>}{a.pedido && <><h3 className="pedido">Pedido para {a.pedir_a || 'ECOM'}</h3><p className="texto">{a.pedido}</p></>}
      <p className="nota">{a.origen === 'ia' ? 'Detectada por la IA' : 'Control automático'}, {fechaHora(a.creado)}</p>
      <div className="acciones pedido">{a.destino && <a className="boton sec" href={'#' + a.destino}>Ver en la plataforma<ArrowRight size={16} /></a>}
        {a.pedido && <button className="boton sec" onClick={() => navigator.clipboard.writeText(a.pedido).catch(() => setFalla('No se pudo copiar. Seleccione el texto.'))}><Copy size={16} />Copiar pedido</button>}
        <button className="boton sec" disabled={va} onClick={() => hacerlo(() => hacer(sb.rpc('descartar_alerta', { p_id: a.id })))}><Check size={16} />Descartar</button></div></Panel>)}
    {cerradas.length > 0 && <Panel t="Cerradas"><ul className="lista">{cerradas.map(a => <li key={a.id}><span>{a.titulo}<small>{a.resuelta ? 'Resuelta' : `Descartada por ${a.descartada_por}`}</small></span><time>{fechaHora(a.resuelta || a.descartada)}</time></li>)}</ul></Panel>}</>
}
