import { useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react'
import { AlertTriangle, Check, CircleDashed, Clock, Eye, EyeOff, X } from 'lucide-react'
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
  seleccion: ['En selección', 'gris', CircleDashed], linea_base: ['Línea de base', 'azul', Clock], implementacion: ['Con IA en marcha', 'azul', Clock], evaluada: ['Evaluada', 'verde', Check],
  propuesta: ['Propuesta', 'ambar', Clock], aprobada: ['Aprobada', 'verde', Check], rechazada: ['Rechazada', 'rojo', X],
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

export const Medidor = ({ v, max, etiqueta, marca = 0 }: { v: number; max: number; etiqueta: string; marca?: number }) =>
  <div className="medidor" role="meter" aria-label={etiqueta} aria-valuenow={v} aria-valuemin={0} aria-valuemax={max}><i style={{ width: Math.min(100, max ? v / max * 100 : 0) + '%' }} />{marca > 0 && marca < max && <s style={{ left: marca / max * 100 + '%' }} />}</div>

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
  // Cancelar el selector de archivos, o una ventana abierta encima, también avisa acá: esos no cierran esta.
  return <dialog ref={r} className={ancho ? 'ancho' : ''} aria-label={t} onCancel={e => { if (e.target !== e.currentTarget) return; e.preventDefault(); cerrar() }}><div className="panel-t"><h2>{t}</h2><button type="button" className="icono" aria-label="Cerrar" onClick={cerrar}><X size={20} /></button></div>{children}</dialog>
}
/** Formulario con envío, espera y error resueltos. */
export function Formulario({ enviar, boton, children, limpiar, espera = 'Un momento', className = '' }: { espera?: string; enviar: (d: Record<string, string>) => Promise<unknown>; boton: string; children: ReactNode; limpiar?: boolean; className?: string }) {
  const [error, setError] = useState(''); const [va, setVa] = useState(false)
  async function on(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = e.currentTarget; setVa(true); setError('')
    try { await enviar(Object.fromEntries(new FormData(f)) as Record<string, string>); if (limpiar) f.reset() } catch (x) { setError(mensajeError(x)) } finally { setVa(false) }
  }
  return <form className={'formulario ' + className} onSubmit={on}>{children}{error && <Falla>{error}</Falla>}<button className="boton" disabled={va} aria-busy={va}>{va ? espera : boton}</button></form>
}
export const Campo = ({ t, ayuda, children }: { t: string; ayuda?: string; children: ReactNode }) => <label className="campo"><span>{t}</span>{children}{ayuda && <small>{ayuda}</small>}</label>

/** Contraseña con opción de verla y aviso de mayúsculas activadas. */
export function Clave({ t, ayuda, ...resto }: { t: string; ayuda?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [ver, setVer] = useState(false); const [mayus, setMayus] = useState(false); const id = useId()
  const mirar = (e: KeyboardEvent<HTMLInputElement>) => setMayus(!!e.getModifierState?.('CapsLock'))
  return <div className="campo"><label htmlFor={id}>{t}</label>
    <div className="clave"><input {...resto} id={id} type={ver ? 'text' : 'password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={id + 'a'} onKeyDown={mirar} onKeyUp={mirar} onBlur={() => setMayus(false)} />
      <button type="button" className="icono" aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} title={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setVer(!ver)}>{ver ? <EyeOff size={19} /> : <Eye size={19} />}</button></div>
    <small id={id + 'a'} role="status">{mayus ? 'Las mayúsculas están activadas.' : ayuda}</small></div>
}
