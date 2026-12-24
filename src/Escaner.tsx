import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Camera, Crop, Images, RotateCw, Trash2 } from 'lucide-react'
import { mensajeError } from './base'
import { Falla, Modal } from './ui'
import { abrirFoto, armar, entera, girar, procesar, type Pagina, type Punto } from './digitalizar'

const MAX = 20
function Vista({ c, t }: { c: HTMLCanvasElement; t: string }) {
  const r = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const v = r.current!, e = Math.min(1, 700 / c.width); v.width = c.width * e; v.height = c.height * e; v.getContext('2d')!.drawImage(c, 0, 0, v.width, v.height) }, [c])
  return <canvas ref={r} role="img" aria-label={t} />
}
const ESQUINA = ['superior izquierda', 'superior derecha', 'inferior derecha', 'inferior izquierda']
function Recorte({ p, listo, volver }: { p: Pagina; listo: (e: Punto[]) => void; volver: () => void }) {
  const [q, setQ] = useState(p.esquinas), svg = useRef<SVGSVGElement>(null), W = p.foto.width, H = p.foto.height
  const poner = (i: number, x: number, y: number) => setQ(a => a.map((v, k) => k === i ? [Math.min(W, Math.max(0, x)), Math.min(H, Math.max(0, y))] as Punto : v))
  const mover = (i: number, e: React.PointerEvent) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const b = svg.current!.getBoundingClientRect(); poner(i, (e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H) }
  const r = Math.max(W, H) / 34
  return <><p>Lleve cada esquina al borde de la hoja.</p><div className="recorte" style={{ aspectRatio: `${W}/${H}`, maxWidth: `min(100%, calc(56vh * ${W / H}))` }}><Vista c={p.foto} t="Foto original" />
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`}><polygon points={q.join(' ')} />{q.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} tabIndex={0} role="button" aria-label={`Esquina ${ESQUINA[i]}. Use las flechas para moverla`}
      onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={e => mover(i, e)}
      onKeyDown={e => { const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]; if (d) { e.preventDefault(); poner(i, x + d[0] * W / 100, y + d[1] * W / 100) } }} />)}</svg></div>
    <div className="acciones"><button type="button" className="boton" onClick={() => listo(q)}>Aplicar recorte</button><button type="button" className="boton sec" onClick={() => setQ(entera(p.foto))}>Usar la foto entera</button><button type="button" className="enlace" onClick={volver}>Cancelar</button></div></>
}

export default function Escaner({ cerrar, listo }: { cerrar: () => void; listo: (f: File, texto: string, sinTexto: boolean) => void }) {
  const [hojas, setHojas] = useState<Pagina[]>([]), [recorta, setRecorta] = useState(''), [va, setVa] = useState(''), [falla, setFalla] = useState(''), vivo = useRef(true)
  useEffect(() => { vivo.current = true; return () => { vivo.current = false } }, [])
  const cambiar = (id: string, f: (p: Pagina) => Pagina) => setHojas(a => a.map(p => p.id === id ? f(p) : p))
  async function sumar(l: FileList | null) {
    if (!l?.length) return; const fotos = [...l].slice(0, MAX - hojas.length); setFalla(fotos.length < l.length ? `Se admiten hasta ${MAX} hojas por documento.` : ''); setVa('Abriendo')
    try { for (const f of fotos) { const p = await abrirFoto(f); if (!vivo.current) return; setHojas(a => [...a, p]) } } catch (e) { setFalla(mensajeError(e)) } finally { setVa('') }
  }
  async function terminar() {
    setFalla(''); setVa('Preparando')
    try {
      const r = await armar(hojas, s => vivo.current && setVa(s)); if (!vivo.current) return
      if (r.bytes.length > 20 * 1048576) throw new Error('El documento supera los 20 MB. Divídalo en dos.')
      listo(new File([r.bytes as BlobPart], `escaneo-${new Date().toLocaleDateString('sv')}.pdf`, { type: 'application/pdf' }), r.texto, r.sinTexto)
    } catch (e) { setFalla(mensajeError(e)); setVa('') }
  }
  const tomar = (t: string, I: typeof Camera, camara: boolean, sec: boolean) => <label className={`boton${sec ? ' sec' : ''}`} aria-disabled={!!va}><I size={17} aria-hidden />{t}<input type="file" className="oculto" accept="image/*" disabled={!!va} multiple={!camara} {...(camara ? { capture: 'environment' as const } : {})} onChange={e => { const f = e.target.files, i = e.target; void sumar(f).finally(() => { i.value = '' }) }} /></label>
  const pag = hojas.find(p => p.id === recorta)
  return createPortal(<Modal t="Escanear documento" cerrar={cerrar} ancho><div className="escaner">
    {pag ? <Recorte key={pag.id} p={pag} volver={() => setRecorta('')} listo={e => { cambiar(pag.id, p => procesar({ ...p, esquinas: e })); setRecorta('') }} /> : <>
      {!hojas.length && <p>Saque una foto por hoja, con buena luz y sobre un fondo oscuro. Se recorta sola y se lee el texto. La foto no sale de su equipo hasta que envíe el documento.</p>}
      {!!hojas.length && <ol className="hojas">{hojas.map((p, i) => <li key={p.id}><Vista c={p.lista} t={`Hoja ${i + 1}`} /><div><b>Hoja {i + 1}</b>
        <button type="button" className="icono" aria-label={`Recortar la hoja ${i + 1}`} disabled={!!va} onClick={() => setRecorta(p.id)}><Crop size={18} /></button><button type="button" className="icono" aria-label={`Girar la hoja ${i + 1}`} disabled={!!va} onClick={() => cambiar(p.id, girar)}><RotateCw size={18} /></button>
        <button type="button" className="icono" aria-label={`Quitar la hoja ${i + 1}`} disabled={!!va} onClick={() => setHojas(a => a.filter(x => x.id !== p.id))}><Trash2 size={18} /></button></div>
        <label className="tilde"><input type="checkbox" checked={p.color} disabled={!!va} onChange={e => { const color = e.target.checked; cambiar(p.id, x => procesar({ ...x, color })) }} />En color</label></li>)}</ol>}
      <div className="acciones">{hojas.length < MAX && <>{tomar(hojas.length ? 'Agregar hoja' : 'Sacar foto', Camera, true, !!hojas.length)}{tomar('Elegir fotos', Images, false, true)}</>}
        {!!hojas.length && <button type="button" className="boton" disabled={!!va} aria-busy={!!va} onClick={terminar}>{va || 'Usar este documento'}</button>}</div>
      <p className="nota" role="status">{va && `${va}. No cierre esta ventana.`}</p></>}
    {falla && <Falla>{falla}</Falla>}</div></Modal>, document.body)
}
