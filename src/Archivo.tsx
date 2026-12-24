import { lazy, Suspense, useRef, useState } from 'react'
import { ExternalLink, FileText, Link2, ScanLine, Upload } from 'lucide-react'
import { mensajeError, sb, type Fila } from './base'
import { Campo, Falla } from './ui'
import { sugerir } from './digitalizar'

const Escaner = lazy(() => import('./Escaner'))

const TIPOS: Record<string, string> = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
const MB = 20, deposito = () => sb.storage.from('respaldos')
const extension = (n: string) => n.split('.').pop()!.toLowerCase()
/** Qué impide subirlo, o vacío si está bien. */
const reparo = (f?: File) => !f ? '' : !TIPOS[extension(f.name)] ? 'Ese formato no se admite. Suba un PDF, una imagen JPG, PNG o WebP, un Word o un Excel.' : f.size > MB * 1048576 ? `El archivo supera los ${MB} MB.` : !f.size ? 'El archivo está vacío.' : ''

async function subir(f: File) {
  const mal = reparo(f); if (mal) throw new Error(mal)
  const { data } = await sb.auth.getSession(), ext = extension(f.name)
  const nombre = f.name.slice(0, -ext.length - 1).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'documento'
  const ruta = `${data.session!.user.id}/${crypto.randomUUID()}/${nombre}.${ext}`
  // El tipo sale de la extensión: algunos equipos no lo informan.
  const { error } = await deposito().upload(ruta, new File([f], f.name, { type: TIPOS[ext] }), { contentType: TIPOS[ext] })
  if (error) throw new Error(/security/i.test(error.message) ? 'Su rol no permite subir archivos.' : /fetch|network/i.test(error.message) ? 'Se cortó la conexión y el archivo no se subió. Vuelva a intentar.' : 'No se pudo subir el archivo. Vuelva a intentar.')
  return ruta
}
export const quitar = (ruta?: string | null) => ruta ? deposito().remove([ruta]).catch(() => {}) : undefined

/** Lee lo elegido en <Documento>, sube el archivo si lo hay y guarda. Si no se puede guardar, no deja el archivo suelto. */
export async function conDocumento(d: Fila, guardar: (doc: { enlace?: string | null; archivo?: string }) => Promise<unknown>) {
  if (d.enlace !== undefined) return guardar({ enlace: d.enlace.trim() || null })
  if (!(d.archivo instanceof File) || !d.archivo.name) return guardar({})
  const archivo = await subir(d.archivo)
  try { return await guardar({ archivo }) } catch (e) { await quitar(archivo); throw e }
}

export function Documento({ t, ayuda, obligatorio, enlace, archivo }: { t: string; ayuda?: string; obligatorio?: boolean; enlace?: string | null; archivo?: string | null }) {
  const [porEnlace, setPorEnlace] = useState(!!enlace), [escanea, setEscanea] = useState(false), [leido, setLeido] = useState<{ texto: string; puso: string[] } | null>(null), entrada = useRef<HTMLInputElement>(null)
  /** Deja el PDF en el mismo campo que un archivo elegido a mano y propone lo que se leyó, sin pisar lo que la persona escribió. */
  function recibir(f: File, texto: string) {
    setEscanea(false); const i = entrada.current; if (!i) return
    const d = new DataTransfer(); d.items.add(f); i.files = d.files; i.setCustomValidity(reparo(f))
    const s = sugerir(texto, new Date().toLocaleDateString('sv')), puso: string[] = []
    for (const [k, t] of [['titulo', 'el nombre'], ['fecha', 'la fecha'], ['valor', 'el monto']] as const) {
      const c = i.form?.elements.namedItem(k); if (!s[k] || !(c instanceof HTMLInputElement) || c.value !== c.defaultValue || (k === 'valor' && !c.dataset.dolares)) continue
      c.value = s[k]!; puso.push(t)
    }
    setLeido({ texto, puso })
  }
  return <div className="documento"><div className="filtros" role="group" aria-label={`Cómo cargar: ${t}`}>
    <button type="button" aria-pressed={!porEnlace} onClick={() => setPorEnlace(false)}><Upload size={15} aria-hidden /> Subir archivo</button>
    <button type="button" onClick={() => { setPorEnlace(false); setEscanea(true) }}><ScanLine size={15} aria-hidden /> Escanear</button>
    <button type="button" aria-pressed={porEnlace} onClick={() => setPorEnlace(true)}><Link2 size={15} aria-hidden /> Pegar enlace</button></div>
    {archivo && <p>Ya está cargado: <Abrir archivo={archivo}>{archivo.split('/').pop()}</Abrir></p>}
    {porEnlace ? <Campo key="e" t={t} ayuda={`Dirección que empieza con https://. ${ayuda ?? ''}`}><input name="enlace" type="url" pattern="https://.*" defaultValue={enlace ?? ''} required={obligatorio} /></Campo>
      : <Campo key="a" t={archivo ? 'Reemplazar por otro archivo' : t} ayuda={`PDF, JPG, PNG, WebP, Word o Excel, hasta ${MB} MB. ${ayuda ?? ''}`}><input ref={entrada} name="archivo" type="file" accept={Object.keys(TIPOS).map(x => '.' + x).join() + ',' + [...new Set(Object.values(TIPOS))].join()} required={obligatorio} onChange={e => { setLeido(null); const i = e.currentTarget; i.setCustomValidity(reparo(i.files?.[0])); i.reportValidity() }} /></Campo>}
    {leido && !porEnlace && <div role="status"><p>{!leido.texto ? 'El documento quedó listo, pero no se pudo leer el texto.' : leido.puso.length ? `Se completó ${leido.puso.join(' y ').replace(/ y (?=.* y )/, ', ')} con lo que se leyó. Contrólelo antes de enviar.` : 'El documento quedó listo y se puede buscar texto dentro del PDF.'}</p>
      {leido.texto && <details><summary>Texto leído</summary><p className="leido">{leido.texto}</p></details>}</div>}
    {escanea && <Suspense fallback={null}><Escaner cerrar={() => setEscanea(false)} listo={recibir} /></Suspense>}</div>
}

/** Abre el enlace o el archivo. El archivo usa una dirección temporal que se pide en el momento. */
export function Abrir({ enlace, archivo, children }: { enlace?: string | null; archivo?: string | null; children: React.ReactNode }) {
  const [falla, setFalla] = useState('')
  if (!archivo) return <a href={enlace!} target="_blank" rel="noreferrer">{children}<ExternalLink size={14} aria-label="Abre en otra pestaña" /></a>
  const abrir = async () => {
    setFalla('')
    const v = window.open('', '_blank'); if (v) v.opener = null // antes de esperar: si no, el navegador la bloquea
    const { data, error } = await deposito().createSignedUrl(archivo, 300, /\.(docx?|xlsx?)$/.test(archivo) ? { download: archivo.split('/').pop()! } : undefined)
    if (error) { v?.close(); return setFalla(/fetch|network/i.test(error.message) ? mensajeError(error) : 'El archivo no está disponible.') }
    if (v) v.location.replace(data.signedUrl); else location.assign(data.signedUrl)
  }
  return <><button type="button" className="enlace archivo" onClick={abrir}><FileText size={15} aria-hidden />{children}</button>{falla && <Falla>{falla}</Falla>}</>
}
