import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, MapPin, RotateCcw, SendHorizontal, X } from 'lucide-react'
import { mensajeError, sb } from './base'
import { irA, sinGuardar } from './foco'
import { Barras, Falla } from './ui'

type M = { rol: 'usuario' | 'asistente'; texto: string; destino?: string }
const IDEAS = ['¿Qué puedo hacer en esta pantalla?', '¿Qué falta para responder a FONPLATA?', '¿Cómo se distribuye el presupuesto?', '¿Qué actividades empiezan en el mes 1?', '¿Cómo presento un informe?']
const Logo = () => <span className="logo-rosa" role="img" aria-label="ECOM" />

/** Convierte [[seccion]] en un enlace, solo si la persona puede abrirla. */
function conEnlaces(t: string, secciones: Record<string, string>): ReactNode[] {
  return t.split(/\[\[(\w+)\]\]/).map((x, i) => i % 2 ? secciones[x] ? <a key={i} href={'#' + x}>{secciones[x]}</a> : x : x.replaceAll('**', ''))
}

export default function Chat({ secciones }: { secciones: Record<string, string> }) {
  const [abierto, setAbierto] = useState(false); const [ms, setMs] = useState<M[]>([]); const [va, setVa] = useState(false); const [error, setError] = useState(''); const [texto, setTexto] = useState(''); const [baja, setBaja] = useState(false)
  const fin = useRef<HTMLDivElement>(null), campo = useRef<HTMLTextAreaElement>(null), boton = useRef<HTMLButtonElement>(null), charla = useRef(0)
  useEffect(() => { if (abierto) campo.current?.focus() }, [abierto])
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }) }, [ms, va, error, abierto])
  // El botón de ayuda abre el chat con la consulta empezada, o lo cierra para no tapar la guía.
  useEffect(() => { const f = (e: Event) => { const t = (e as CustomEvent<string>).detail; setAbierto(!!t); if (t) { setTexto(t); setTimeout(() => { const c = campo.current; c?.focus(); c?.setSelectionRange(t.length, t.length) }) } }; addEventListener('consultar', f); return () => removeEventListener('consultar', f) }, [])
  const cerrar = () => { setAbierto(false); setTimeout(() => boton.current?.focus()) }
  const ir = (d: string) => { if (d !== 'recorrido') setBaja(true); irA(d) }
  async function enviar(t: string) {
    if (!t.trim() || va) return
    const n = charla.current, previos = ms, pantalla = location.hash.slice(1); const lista: M[] = [...ms, { rol: 'usuario', texto: t.trim() }]; setMs(lista); setTexto(''); setError(''); setVa(true)
    try {
      const { data, error } = await sb.functions.invoke('chat', { body: { mensajes: lista.slice(-12).map(({ rol, texto, destino }) => ({ rol, texto, destino })), pantalla } })
      if (error) { const d = await (error as any).context?.json?.().catch(() => null); throw new Error(d?.error || 'No hay conexión con el chat. Vuelva a intentar.') }
      if (n !== charla.current) return
      const destino = typeof data.destino === 'string' && secciones[data.destino.split('/')[0]] ? data.destino as string : undefined
      // Si mientras tanto cambió de pantalla o tiene algo sin guardar, se ofrece el enlace en lugar de moverla.
      const mover = !!destino && destino !== 'recorrido' && location.hash.slice(1) === pantalla && !sinGuardar()
      setMs([...lista, { rol: 'asistente', texto: data.texto, destino }]); if (mover) ir(destino)
    } catch (x) { if (n === charla.current) { setError(mensajeError(x)); setMs(previos); setTexto(t) } } finally { if (n === charla.current) setVa(false) }
  }
  if (!abierto) return <button ref={boton} className="chat-boton" aria-label="Abrir el chat de consultas" onClick={() => setAbierto(true)}><Logo /><span>Consultar</span></button>
  return <section className={'chat' + (baja ? ' baja' : '')} aria-label="Chat de consultas" onKeyDown={e => { if (e.key === 'Escape') cerrar() }}>
    <header><Logo /><b>Consultas</b>{ms.length > 0 && <button className="icono" aria-label="Empezar de nuevo" title="Empezar de nuevo" onClick={() => { charla.current++; setMs([]); setBaja(false); setError(''); setVa(false); campo.current?.focus() }}><RotateCcw size={18} /></button>}<button className="icono" aria-label="Cerrar el chat" onClick={cerrar}><X size={20} /></button></header>
    <div className="chat-cuerpo" role="log" aria-live="polite">
      {!ms.length && <><p>Pregunte sobre el proyecto, el presupuesto, los cursos o cómo usar la plataforma. La respuesta abre la pantalla que corresponde.</p><ul>{IDEAS.map(i => <li key={i}><button onClick={() => enviar(i)}>{i}</button></li>)}</ul></>}
      {ms.map((m, i) => <div key={i} className={'burbuja ' + m.rol}>{m.rol === 'asistente' ? conEnlaces(m.texto, secciones) : m.texto}
        {m.destino && <a className="destino" href={'#' + m.destino} onClick={e => { e.preventDefault(); ir(m.destino!) }}>{location.hash.slice(1) === m.destino ? <><MapPin size={15} />En pantalla: </> : <><ArrowRight size={15} />Ir a </>}{secciones[m.destino.split('/')[0]]}</a>}</div>)}
      {va && <p className="burbuja asistente" role="status"><Barras className="viva" /><span className="oculto">Preparando la respuesta</span></p>}
      {error && <Falla>{error}</Falla>}<div ref={fin} /></div>
    <form onSubmit={e => { e.preventDefault(); enviar(texto) }}><textarea ref={campo} rows={2} maxLength={1000} aria-label="Consulta" placeholder="Escriba su consulta" value={texto} onChange={e => setTexto(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); enviar(texto) } }} /><button className="boton" aria-label="Enviar" disabled={va || !texto.trim()}><SendHorizontal size={18} /></button></form>
    <small>Responde una IA y puede equivocarse. No escriba datos personales.</small></section>
}
