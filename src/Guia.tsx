import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, ArrowRight, Check, MessageCircleQuestion, Route, X } from 'lucide-react'
import { PIEZAS, RECORRIDOS, SECCIONES, explicar, puedeVer, type Pieza } from '../supabase/functions/chat/guia'
import type { Perfil } from './base'
import { sinGuardar } from './foco'
import { Barras } from './ui'

type Caja = { x: number; y: number; w: number; h: number }
type Modo = { que: 'mapa' | 'fin' | 'ayuda' } | { que: 'parada'; n: number } | null
const seccionDe = () => location.hash.slice(1).split('/')[0]
/** Abre el chat con una consulta empezada. Sin texto, lo cierra. */
const chat = (texto = '') => dispatchEvent(new CustomEvent('consultar', { detail: texto }))

/** Primer elemento a la vista que explica la pieza. Las de una sección solo se buscan cuando esa sección está abierta. */
function hallar(p: Pieza): Element | undefined {
  if (!p.en) return
  const base = p.seccion === '*' ? document : document.querySelector(`#contenido[data-seccion="${p.seccion}"]`)
  return [...base?.querySelectorAll(p.en) ?? []].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 })
}
/** Sigue la posición de los elementos mientras la guía está abierta, aunque la pantalla se mueva o se actualice. */
function useCajas(piezas: Pieza[]): (Caja | null)[] {
  const [cajas, setCajas] = useState<(Caja | null)[]>([])
  useEffect(() => {
    let f = 0, antes = ''
    const mirar = () => {
      const c = piezas.map(p => { const r = hallar(p)?.getBoundingClientRect(); return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null })
      const k = JSON.stringify(c); if (k !== antes) { antes = k; setCajas(c) }
      f = requestAnimationFrame(mirar)
    }
    mirar(); return () => cancelAnimationFrame(f)
  }, [piezas])
  return cajas
}
function acercar(e: Element) {
  if (e.closest('aside, .chat-boton, .ayuda-boton')) return e.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  const r = e.getBoundingClientRect(), libre = innerHeight - r.height
  scrollTo({ top: scrollY + r.top - (innerWidth > 820 ? Math.max(90, Math.min(libre / 2, 220)) : 84), behavior: 'instant' })
}

/** Capa modal transparente: el resto de la pantalla queda inactivo y el foco no se escapa. */
function Capa({ children, nombre, cerrar, clase = '', tecla }: { children: any; nombre: string; cerrar: () => void; clase?: string; tecla?: (k: string) => void }) {
  const r = useRef<HTMLDialogElement>(null)
  useEffect(() => { const antes = document.activeElement as HTMLElement | null; r.current?.showModal(); return () => { if (antes?.isConnected) antes.focus({ preventScroll: true }) } }, [])
  return <dialog ref={r} className={'capa ' + clase} aria-label={nombre} onCancel={e => { e.preventDefault(); cerrar() }} onKeyDown={e => tecla?.(e.key)}>{children}</dialog>
}

/** Luz sobre un elemento y su explicación al lado. */
function Luz({ caja, clave, children }: { caja: Caja | null; clave: string; children: any }) {
  const t = useRef<HTMLDivElement>(null); const [alto, setAlto] = useState(240); const [, medir] = useState(0)
  useLayoutEffect(() => { const h = t.current?.offsetHeight; if (h && h !== alto) setAlto(h) })
  useEffect(() => { const f = () => medir(x => x + 1); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  useEffect(() => { t.current?.focus({ preventScroll: true }) }, [clave])
  const W = innerWidth, H = innerHeight, chico = W <= 820, m = 14, an = chico ? W - 2 * m : 380
  let luz: CSSProperties = { left: W / 2, top: H / 2, width: 0, height: 0, opacity: 0 }, tarjeta: CSSProperties = { left: (W - an) / 2, top: Math.max(m, (H - alto) / 2), width: an }
  if (caja) {
    const p = 8, x1 = Math.max(6, caja.x - p), x2 = Math.min(W - 6, caja.x + caja.w + p); let y1 = Math.max(6, caja.y - p), y2 = Math.min(H - 6, caja.y + caja.h + p)
    const fijar = (v: number, max: number) => Math.max(m, Math.min(v, max - m))
    if (chico) {
      const abajo = (y1 + Math.min(y2, y1 + 160)) / 2 < H / 2
      if (abajo) y2 = Math.max(y1 + 40, Math.min(y2, H - alto - 2 * m - 6)); else y1 = Math.min(y2 - 40, Math.max(y1, alto + 2 * m + 6))
      tarjeta = { left: m, width: an, top: abajo ? H - alto - m : m }
    } else {
      const medio = fijar((y1 + y2) / 2 - alto / 2, H - alto)
      if (W - x2 > an + 2 * m + 8) tarjeta = { left: x2 + m + 8, top: medio, width: an }
      else if (x1 > an + 2 * m + 8) tarjeta = { left: x1 - an - m - 8, top: medio, width: an }
      else {
        const lado = fijar(x2 - an, W - an)
        if (y1 > alto + 2 * m + 8 && H - y2 <= alto + 2 * m + 8) tarjeta = { left: lado, top: y1 - alto - m - 8, width: an }
        else { y2 = Math.max(y1 + 60, Math.min(y2, H - alto - 2 * m - 8)); tarjeta = { left: lado, top: Math.min(y2 + m + 8, H - alto - m), width: an } }
      }
    }
    luz = { left: x1, top: y1, width: Math.max(0, x2 - x1), height: Math.max(0, y2 - y1) }
  }
  return <>{!caja && <div className="penumbra" />}<div className="luz" style={luz} aria-hidden /><div ref={t} tabIndex={-1} className="ficha" style={tarjeta}>{children}</div></>
}

export default function Guia({ yo, seccion, inicio, conChat }: { yo: Perfil; seccion: string; inicio: string; conChat: boolean }) {
  const llave = 'recorrido:' + yo.id, paradas = useMemo(() => RECORRIDOS[yo.rol].map(id => PIEZAS.find(p => p.id === id)!), [yo.rol])
  const [hechas, setHechas] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(llave) || '[]') } catch { return [] } })
  const [modo, setModo] = useState<Modo>(() => localStorage.getItem(llave) === null || seccionDe() === 'recorrido' ? { que: 'mapa' } : null)
  const [aviso, setAviso] = useState('')
  useEffect(() => { if (modo) chat() }, [modo])
  useEffect(() => {
    const f = () => { if (seccionDe() === 'recorrido') abrirMapa() }
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f)
  }, [])
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(''), 6000); return () => clearTimeout(t) }, [aviso])
  // El recorrido cambia de pantalla: si hay un texto a medio escribir, se perdería.
  function abrirMapa() { if (sinGuardar()) { setModo(null); setAviso('Guarde o borre lo que está escribiendo y vuelva a abrir el recorrido.') } else setModo({ que: 'mapa' }) }
  const anotar = (l: string[]) => { setHechas(l); localStorage.setItem(llave, JSON.stringify(l)) }
  const cerrar = useCallback(() => { setModo(null); if (localStorage.getItem(llave) === null) localStorage.setItem(llave, '[]'); if (seccionDe() === 'recorrido') location.replace('#' + inicio) }, [llave, inicio])
  const ir = (n: number) => {
    if (modo?.que === 'parada') { const id = paradas[modo.n].id; if (!hechas.includes(id)) anotar([...hechas, id]) }
    setModo(n < 0 ? { que: 'mapa' } : n >= paradas.length ? { que: 'fin' } : { que: 'parada', n })
  }
  return <>
    <button className={'ayuda-boton' + (conChat ? '' : ' sola')} aria-label="Ayuda: explicar esta pantalla" title="Ayuda" onClick={() => setModo({ que: 'ayuda' })}>?</button>
    {aviso && <p className="aviso-guia" role="status">{aviso}</p>}
    {(modo?.que === 'mapa' || modo?.que === 'fin') && <Mapa key={modo.que} yo={yo} paradas={paradas} hechas={hechas} fin={modo.que === 'fin'} ir={ir} cerrar={() => { if (modo.que === 'fin') location.hash = inicio; cerrar() }} />}
    {modo?.que === 'parada' && <Parada n={modo.n} paradas={paradas} yo={yo} inicio={inicio} seccion={seccion} ir={ir} cerrar={cerrar} />}
    {modo?.que === 'ayuda' && <Ayuda yo={yo} seccion={seccion} conChat={conChat} cerrar={cerrar} recorrido={abrirMapa} />}
  </>
}

/** Mapa de ruta: portada y cierre del recorrido. */
function Mapa({ yo, paradas, hechas, fin, ir, cerrar }: { yo: Perfil; paradas: Pieza[]; hechas: string[]; fin: boolean; ir: (n: number) => void; cerrar: () => void }) {
  const b = useRef<HTMLButtonElement>(null); useEffect(() => { b.current?.focus({ preventScroll: true }) }, [])
  const sigue = paradas.findIndex(p => !hechas.includes(p.id)), empezado = hechas.length > 0 && sigue >= 0
  return <Capa nombre="Recorrido por la plataforma" cerrar={cerrar} clase="mapa"><div className="mapa-c">
    <div className="mapa-t"><Barras />
      <h2>{fin ? 'Ya conoce la plataforma' : `Le damos la bienvenida, ${yo.nombre}`}</h2>
      <p>{fin ? 'Cuando tenga una duda, toque el botón «?» y elija lo que quiera entender.' : `Conozca la plataforma en ${paradas.length} paradas. Puede salir cuando quiera y retomar desde el botón «?».`}</p>
      <div className="mapa-b">{fin ? <button ref={b} className="boton" onClick={cerrar}>Empezar a usarla</button> : <><button ref={b} className="boton" onClick={() => ir(empezado ? sigue : 0)}>{empezado ? 'Continuar el recorrido' : 'Iniciar el recorrido'}<ArrowRight size={18} /></button><button className="boton hueco" onClick={cerrar}>Ahora no</button></>}</div></div>
    <ol className="ruta">{paradas.map((p, i) => { const ok = fin || hechas.includes(p.id); return <li key={p.id} className={ok ? 'ok' : i === sigue ? 'sigue' : ''} style={{ '--i': i } as CSSProperties}>
      <button onClick={() => ir(i)}><i aria-hidden>{ok ? <Check size={15} strokeWidth={3.2} /> : i + 1}</i><span>{p.seccion === '*' ? p.t : SECCIONES[p.seccion].t}{ok && <span className="oculto"> (vista)</span>}</span></button></li> })}</ol>
  </div></Capa>
}

function Parada({ n, paradas, yo, inicio, seccion, ir, cerrar }: { n: number; paradas: Pieza[]; yo: Perfil; inicio: string; seccion: string; ir: (n: number) => void; cerrar: () => void }) {
  const p = paradas[n], lista = useMemo(() => [p], [p]), [caja] = useCajas(lista); const [lista_, setLista] = useState('')
  const destino = p.seccion === '*' ? (n === 0 ? inicio : seccion) : p.seccion
  useEffect(() => {
    if (seccion !== destino || location.hash.includes('/')) location.hash = destino
    // Espera a que la pantalla cargue. Si el elemento no está (por ejemplo, una lista vacía), explica igual, sin señalar.
    let vivo = true; const t0 = Date.now()
    const probar = () => {
      if (!vivo) return
      const e = hallar(p), cargando = !!document.querySelector('#contenido .cargando')
      if (e && !cargando) { acercar(e); setLista(p.id) } else if (Date.now() - t0 > (cargando ? 8000 : 900)) setLista(p.id); else setTimeout(probar, 60)
    }
    probar(); return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p])
  const pronto = lista_ === p.id, s = SECCIONES[p.seccion]
  return <Capa nombre={`Recorrido, parada ${n + 1} de ${paradas.length}`} cerrar={cerrar} tecla={k => { if (k === 'ArrowRight') ir(n + 1); if (k === 'ArrowLeft') ir(n - 1) }}>
    <Luz caja={pronto ? caja ?? null : null} clave={p.id}>
      <div className="tramo" aria-hidden>{paradas.map((x, i) => <i key={x.id} className={i < n ? 'ok' : i === n ? 'aca' : ''} />)}</div>
      <div className="ficha-t"><h2>{s ? s.t : p.t}</h2><button className="icono" aria-label="Salir del recorrido" title="Salir" onClick={cerrar}><X size={20} /></button></div>
      <div aria-live="polite">{s && <p>{s.texto}</p>}<p>{s && <b>{p.t}. </b>}{explicar(p, yo.rol)}</p></div>
      <div className="ficha-b"><small>{n + 1} de {paradas.length}</small><button className="boton hueco" onClick={() => ir(n - 1)}><ArrowLeft size={17} />{n ? 'Anterior' : 'Mapa'}</button><button className="boton" onClick={() => ir(n + 1)}>{n + 1 < paradas.length ? 'Siguiente' : 'Terminar'}<ArrowRight size={17} /></button></div>
    </Luz></Capa>
}

/** Modo ayuda: todo lo que se puede explicar queda marcado y se toca para leer qué es. */
function Ayuda({ yo, seccion, conChat, cerrar, recorrido }: { yo: Perfil; seccion: string; conChat: boolean; cerrar: () => void; recorrido: () => void }) {
  const piezas = useMemo(() => {
    const enlaces: Pieza[] = Object.entries(SECCIONES).filter(([k, s]) => k !== 'cuenta' && puedeVer(s, yo.rol)).map(([k, s]) => ({ id: 'ir-' + k, seccion: '*', t: s.t, texto: s.texto, en: `aside nav a[href="#${k}"]` }))
    return [...enlaces, ...PIEZAS.filter(p => p.en && p.id !== 'ayuda' && (p.seccion === '*' || p.seccion === seccion) && puedeVer(p, yo.rol)).map(p => p.id === 'menu' ? { ...p, en: 'aside .menu' } : p)]
  }, [seccion, yo.rol])
  const cajas = useCajas(piezas); const [id, setId] = useState(''); const i = piezas.findIndex(p => p.id === id), sel = piezas[i]
  const elegir = (p: Pieza) => { const e = hallar(p); if (e) { const r = e.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 40) acercar(e) } setId(p.id) }
  // Los más grandes abajo, para que lo que está adentro también se pueda tocar.
  const orden = piezas.map((p, k) => ({ p, c: cajas[k] })).filter((x): x is { p: Pieza; c: Caja } => !!x.c).sort((a, b) => b.c.w * b.c.h - a.c.w * a.c.h)
  return <Capa nombre="Ayuda de esta pantalla" cerrar={() => sel ? setId('') : cerrar()}>
    {sel ? <Luz caja={cajas[i] ?? null} clave={sel.id}>
      <div className="ficha-t"><h2>{sel.t}</h2><button className="icono" aria-label="Salir de la ayuda" title="Salir" onClick={cerrar}><X size={20} /></button></div>
      <p>{explicar(sel, yo.rol)}</p>
      <div className="ficha-b"><button className="boton hueco" onClick={() => setId('')}><ArrowLeft size={17} />Elegir otra</button>{conChat && <button className="boton" onClick={() => { cerrar(); setTimeout(() => chat(`Sobre «${sel.t}»: `)) }}><MessageCircleQuestion size={17} />Preguntar</button>}</div>
    </Luz> : <>
      {orden.map(({ p, c }) => <button key={p.id} className={'punto-ayuda' + (p.en?.startsWith('aside') ? ' menu-a' : '')} aria-label={`Qué es: ${p.t}`} style={p.en?.startsWith('aside') ? { left: c.x + 1, top: c.y + 2, width: c.w - 2, height: c.h - 4 } : { left: c.x - 3, top: c.y - 3, width: c.w + 6, height: c.h + 6 }} onFocus={e => { if (e.currentTarget.matches(':focus-visible') && (c.y < 60 || c.y > innerHeight - 120)) { const el = hallar(p); if (el) acercar(el) } }} onClick={() => elegir(p)}><i aria-hidden>?</i></button>)}
      <div className="barra-ayuda"><p>Toque lo que quiera entender</p><button className="boton hueco" onClick={recorrido}><Route size={17} />Recorrido</button><button className="icono" aria-label="Salir de la ayuda" title="Salir" onClick={cerrar}><X size={20} /></button></div></>}
  </Capa>
}
