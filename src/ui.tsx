import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AlertTriangle, Check, CircleDashed, Clock, Eye, X } from 'lucide-react'
import { mensajeError } from './base'

/** Las tres barras de la E de ECOM: marca de carga y de avance. */
export const Barras = ({ className = '' }: { className?: string }) => <span className={'barras ' + className} aria-hidden><i /><i /><i /></span>
export const Cargando = () => <div className="cargando" role="status"><Barras className="viva" /><span>Cargando datos</span></div>
export const Falla = ({ children }: { children: ReactNode }) => <p className="falla" role="alert"><AlertTriangle size={16} />{children}</p>
export const Vacio = ({ titulo, children }: { titulo: string; children?: ReactNode }) => <div className="vacio"><Barras /><b>{titulo}</b>{children && <p>{children}</p>}</div>

export const Titulo = ({ t, children, acciones }: { t: string; children?: ReactNode; acciones?: ReactNode }) =>
  <header className="titulo"><div><h1>{t}</h1>{children && <p>{children}</p>}</div>{acciones && <div className="acciones">{acciones}</div>}</header>
export const Panel = ({ t, extra, children, className = '', foco }: { foco?: string; t?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) =>
  <section className={'panel ' + className} data-foco={foco}>{t && <div className="panel-t"><h2>{t}</h2>{extra}</div>}{children}</section>

const E: Record<string, [string, string, any]> = {
  pendiente: ['Pendiente', 'gris', CircleDashed], en_curso: ['En curso', 'azul', Clock], completada: ['Completada', 'verde', Check], demorada: ['Demorada', 'rojo', AlertTriangle],
  en_elaboracion: ['En elaboración', 'azul', Clock], en_revision: ['En revisión', 'ambar', Eye], aprobado: ['Aprobado', 'verde', Check],
  en_preparacion: ['En preparación', 'azul', Clock], respondido: ['Respondido', 'verde', Check], cerrado: ['Cerrado', 'verde', Check],
  previsto: ['Previsto', 'gris', CircleDashed], solicitado: ['Solicitado', 'ambar', Clock], recibido: ['Recibido', 'verde', Check], observado: ['Con observaciones', 'ambar', AlertTriangle],
  formulacion: ['En formulación', 'ambar', Clock], ejecucion: ['En ejecución', 'azul', Clock],
  borrador: ['Borrador', 'gris', CircleDashed], presentado: ['Presentado', 'verde', Check], convocatoria: ['En convocatoria', 'azul', Clock], finalizada: ['Finalizada', 'verde', Check],
  sin_evaluar: ['Sin evaluar', 'gris', CircleDashed], bajo: ['Bajo', 'verde', Check], medio: ['Medio', 'ambar', AlertTriangle], alto: ['Alto', 'rojo', AlertTriangle],
}
export const nombreEstado = (e: string) => E[e]?.[0] ?? e
export function Estado({ e }: { e: string }) { const [t, c, I] = E[e] ?? [e, 'gris', CircleDashed]; return <span className={'estado ' + c}><I size={13} />{t}</span> }
export function Elegir({ valor, opciones, cambiar, etiqueta, editable }: { valor: string; opciones: string[]; cambiar: (v: string) => Promise<unknown>; etiqueta: string; editable: boolean }) {
  const [error, setError] = useState(''); const [va, setVa] = useState(false)
  if (!editable) return <Estado e={valor} />
  return <span className="elegir"><select className={'estado ' + (E[valor]?.[1] ?? 'gris')} aria-label={etiqueta} value={valor} disabled={va}
    onChange={e => { setVa(true); setError(''); cambiar(e.target.value).catch(x => setError(mensajeError(x))).finally(() => setVa(false)) }}>
    {opciones.map(o => <option key={o} value={o}>{nombreEstado(o)}</option>)}</select>{error && <small role="alert">{error}</small>}</span>
}

export const Medidor = ({ v, max, etiqueta }: { v: number; max: number; etiqueta: string }) =>
  <div className="medidor" role="meter" aria-label={etiqueta} aria-valuenow={v} aria-valuemin={0} aria-valuemax={max}><i style={{ width: Math.min(100, max ? v / max * 100 : 0) + '%' }} /></div>

export function BarrasH({ datos, limite = 10 }: { datos: { n: string; c: number }[]; limite?: number }) {
  const [todo, setTodo] = useState(false); const max = Math.max(1, ...datos.map(d => d.c)); const ver = todo ? datos : datos.slice(0, limite)
  return <><ul className="barrash">{ver.map(d => <li key={d.n} title={`${d.n}: ${d.c}`}><span>{d.n}</span><div><i style={{ width: `calc((100% - 44px) * ${d.c / max})` }} /><b>{d.c}</b></div></li>)}</ul>
    {datos.length > limite && <button className="enlace" onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `Ver los ${datos.length}`}</button>}</>
}
export function Columnas({ datos, resaltar }: { datos: { n: string; c: number; det?: string }[]; resaltar?: (i: number) => boolean }) {
  const max = Math.max(1, ...datos.map(d => d.c))
  return <ul className="columnas">{datos.map((d, i) => <li key={d.n} title={`${d.det ?? d.n}: ${d.c}`}><b>{d.c}</b><i className={resaltar && !resaltar(i) ? 'suave' : ''} style={{ height: Math.max(2, d.c / max * 130) }} /><span>{d.n}</span></li>)}</ul>
}

export function Modal({ t, cerrar, children, ancho }: { t: string; cerrar: () => void; children: ReactNode; ancho?: boolean }) {
  const r = useRef<HTMLDialogElement>(null)
  useEffect(() => { r.current?.showModal() }, [])
  return <dialog ref={r} className={ancho ? 'ancho' : ''} aria-label={t} onCancel={e => { e.preventDefault(); cerrar() }}><div className="panel-t"><h2>{t}</h2><button className="icono" aria-label="Cerrar" onClick={cerrar}><X size={20} /></button></div>{children}</dialog>
}
/** Formulario con envío, espera y error resueltos. */
export function Formulario({ enviar, boton, children, limpiar, className = '' }: { enviar: (d: Record<string, string>) => Promise<unknown>; boton: string; children: ReactNode; limpiar?: boolean; className?: string }) {
  const [error, setError] = useState(''); const [va, setVa] = useState(false)
  async function on(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = e.currentTarget; setVa(true); setError('')
    try { await enviar(Object.fromEntries(new FormData(f)) as Record<string, string>); if (limpiar) f.reset() } catch (x) { setError(mensajeError(x)) } finally { setVa(false) }
  }
  return <form className={'formulario ' + className} onSubmit={on}>{children}{error && <Falla>{error}</Falla>}<button className="boton" disabled={va}>{va ? 'Un momento' : boton}</button></form>
}
export const Campo = ({ t, ayuda, children }: { t: string; ayuda?: string; children: ReactNode }) => <label className="campo"><span>{t}</span>{children}{ayuda && <small>{ayuda}</small>}</label>
