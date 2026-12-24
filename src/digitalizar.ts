// Escáner en el propio equipo: recorta, endereza, limpia, lee el texto y arma el PDF. Ninguna imagen sale del navegador.
export type Punto = [number, number]
export type Pagina = { id: string; foto: HTMLCanvasElement; esquinas: Punto[]; color: boolean; lista: HTMLCanvasElement }
const lienzo = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
const pincel = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!
const largo = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1])
const limitar = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const LADO = 2200

export async function abrirFoto(f: Blob): Promise<Pagina> {
  const b = await createImageBitmap(f).catch(() => { throw new Error('No se pudo abrir la imagen. Pruebe con una foto JPG o PNG.') })
  const e = Math.min(1, LADO / Math.max(b.width, b.height)), foto = lienzo(b.width * e, b.height * e)
  pincel(foto).drawImage(b, 0, 0, foto.width, foto.height); b.close()
  return procesar({ id: crypto.randomUUID(), foto, esquinas: detectar(foto), color: false, lista: foto })
}
export const procesar = (p: Pagina): Pagina => { const lista = enderezar(p.foto, p.esquinas); if (!p.color) limpiar(lista); return { ...p, lista } }
export const entera = (c: HTMLCanvasElement): Punto[] => [[0, 0], [c.width, 0], [c.width, c.height], [0, c.height]]
export function girar(p: Pagina): Pagina {
  const c = lienzo(p.foto.height, p.foto.width), x = pincel(c), h = p.foto.height
  x.translate(h, 0); x.rotate(Math.PI / 2); x.drawImage(p.foto, 0, 0)
  const g = p.esquinas.map(([a, b]) => [h - b, a] as Punto); return procesar({ ...p, foto: c, esquinas: [g[3], g[0], g[1], g[2]] })
}

/** Busca la hoja: la mancha clara más grande. Si no es clara y con cuatro lados, propone la foto entera. */
export function detectar(foto: HTMLCanvasElement): Punto[] {
  const e = 320 / Math.max(foto.width, foto.height), c = lienzo(foto.width * e, foto.height * e), w = c.width, h = c.height, x = pincel(c)
  x.drawImage(foto, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hist = new Array(256).fill(0)
  for (let i = 0; i < g.length; i++) hist[g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8]++
  let suma = 0, sb = 0, wb = 0, mejor = -1, corte = 128; for (let i = 0; i < 256; i++) suma += i * hist[i]
  for (let i = 0; i < 256; i++) { wb += hist[i]; const wf = g.length - wb; if (!wb || !wf) continue; sb += i * hist[i]; const v = wb * wf * (sb / wb - (suma - sb) / wf) ** 2; if (v > mejor) { mejor = v; corte = i } }
  const visto = new Uint8Array(w * h); let grande: number[] = []
  for (let i = 0; i < g.length; i++) if (!visto[i] && g[i] > corte) {
    const m = [i]; visto[i] = 1
    for (let k = 0; k < m.length; k++) { const p = m[k], px = p % w; for (const q of [px ? p - 1 : -1, px < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < g.length && !visto[q] && g[q] > corte) { visto[q] = 1; m.push(q) } }
    if (m.length > grande.length) grande = m
  }
  const ext = (f: (x: number, y: number) => number) => { let r: Punto = [0, 0], b = -Infinity; for (const p of grande) { const a = p % w, o = (p / w) | 0, v = f(a, o); if (v > b) { b = v; r = [a, o] } } return r }
  const q = [ext((a, b) => -a - b), ext((a, b) => a - b), ext((a, b) => a + b), ext((a, b) => b - a)]
  const area = Math.abs(q.reduce((s, [a, b], i) => { const [c2, d2] = q[(i + 1) % 4]; return s + a * d2 - c2 * b }, 0)) / 2
  if (area < w * h * .2 || area > w * h * .97 || grande.length < area * .7) return entera(foto)
  return q.map(([a, b]) => [limitar((a + .5) / e, 0, foto.width), limitar((b + .5) / e, 0, foto.height)] as Punto)
}

/** Lleva el cuadrilátero elegido a un rectángulo. */
function enderezar(foto: HTMLCanvasElement, [a, b, c, d]: Punto[]) {
  const W = Math.max(largo(a, b), largo(d, c)), H = Math.max(largo(a, d), largo(b, c)), s = lienzo(W, H), w = s.width, h = s.height
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1], den = dx1 * dy2 - dx2 * dy1 || 1e-9
  const g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den, m = [b[0] - a[0] + g * b[0], d[0] - a[0] + k * d[0], a[0], b[1] - a[1] + g * b[1], d[1] - a[1] + k * d[1], a[1]]
  const F = pincel(foto).getImageData(0, 0, foto.width, foto.height), fd = F.data, fw = foto.width, fh = foto.height, S = pincel(s).createImageData(w, h), sd = S.data
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    const u = (x + .5) / w, v = (y + .5) / h, z = g * u + k * v + 1, px = limitar((m[0] * u + m[1] * v + m[2]) / z - .5, 0, fw - 1.001), py = limitar((m[3] * u + m[4] * v + m[5]) / z - .5, 0, fh - 1.001)
    const ix = px | 0, iy = py | 0, tx = px - ix, ty = py - iy, i = (iy * fw + ix) * 4, j = i + (ix + 1 < fw ? 4 : 0), n = iy + 1 < fh ? fw * 4 : 0
    for (let t = 0; t < 3; t++) sd[o + t] = (fd[i + t] * (1 - tx) + fd[j + t] * tx) * (1 - ty) + (fd[i + n + t] * (1 - tx) + fd[j + n + t] * tx) * ty
    sd[o + 3] = 255
  }
  pincel(s).putImageData(S, 0, 0); return s
}

/** Blanco y negro parejo: compara cada punto con el papel que lo rodea, así desaparecen las sombras. */
function limpiar(c: HTMLCanvasElement) {
  const w = c.width, h = c.height, x = pincel(c), I = x.getImageData(0, 0, w, h), d = I.data, T = 24, bw = Math.ceil(w / T), bh = Math.ceil(h / T), papel = new Float32Array(bw * bh), g = new Uint8Array(w * h)
  for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8
  const hist = new Uint16Array(256)
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    hist.fill(0); let n = 0; for (let y = by * T; y < Math.min(h, by * T + T); y += 2) for (let q = bx * T; q < Math.min(w, bx * T + T); q += 2) { hist[g[y * w + q]]++; n++ }
    let ac = 0, v = 255; while (v > 0 && (ac += hist[v]) < n * .15) v--; papel[by * bw + bx] = v
  }
  const max = papel.map((_, i) => { const bx = i % bw, by = (i / bw) | 0; let m = 0; for (let y = Math.max(0, by - 2); y <= Math.min(bh - 1, by + 2); y++) for (let q = Math.max(0, bx - 2); q <= Math.min(bw - 1, bx + 2); q++) m = Math.max(m, papel[y * bw + q]); return m })
  for (let y = 0, i = 0; y < h; y++) {
    const fy = limitar(y / T - .5, 0, bh - 1), y0 = fy | 0, y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0
    for (let q = 0; q < w; q++, i++) {
      const fx = limitar(q / T - .5, 0, bw - 1), x0 = fx | 0, x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0
      const p = (max[y0 * bw + x0] * (1 - tx) + max[y0 * bw + x1] * tx) * (1 - ty) + (max[y1 * bw + x0] * (1 - tx) + max[y1 * bw + x1] * tx) * ty
      const v = limitar((g[i] / Math.max(p, 40) - .3) / .58 * 255, 0, 255); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v
    }
  }
  x.putImageData(I, 0, 0)
}

type Palabra = { t: string; x0: number; y0: number; x1: number; y1: number }
const OCR = '/assets/ocr'
/** El lector suele confundir el signo de «N°». */
const numero = (s: string) => s.replace(/\bN[*"”']/g, 'N°')
/** Lee las hojas en orden. Las piezas del lector están en el mismo sitio. */
async function leer(hojas: HTMLCanvasElement[], avance: (s: string) => void) {
  avance('Preparando el lector'); const { createWorker } = await import('tesseract.js')
  const base = location.origin + OCR, lector = await createWorker('spa', 1, { workerPath: base + '/worker.min.js', corePath: base, langPath: base, workerBlobURL: false })
  try {
    const r: { texto: string; palabras: Palabra[] }[] = []
    for (const [i, h] of hojas.entries()) {
      avance(hojas.length > 1 ? `Leyendo la hoja ${i + 1} de ${hojas.length}` : 'Leyendo el texto')
      const { data } = await lector.recognize(h, {}, { text: true, blocks: true })
      const palabras = (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words))).filter(p => p.confidence > 10).map(p => ({ t: numero(p.text), ...p.bbox }))
      r.push({ texto: numero(data.text.trim()), palabras })
    }
    return r
  } finally { await lector.terminate() }
}

export async function armar(paginas: Pagina[], avance: (s: string) => void) {
  const hojas = paginas.map(p => p.lista); let leido: Awaited<ReturnType<typeof leer>> = [], sinTexto = false
  try { leido = await leer(hojas, avance) } catch (e) { console.warn('No se pudo leer el texto', e); sinTexto = true }
  avance('Armando el PDF')
  const L = await import('pdf-lib'), pdf = await L.PDFDocument.create(), letra = await pdf.embedFont(L.StandardFonts.Helvetica)
  for (const [i, h] of hojas.entries()) {
    const jpg = await new Promise<Blob>((si, no) => h.toBlob(b => b ? si(b) : no(new Error('No se pudo armar el PDF.')), 'image/jpeg', .78)), img = await pdf.embedJpg(await jpg.arrayBuffer())
    const e = (h.width > h.height ? 842 : 595) / h.width, hoja = pdf.addPage([h.width * e, h.height * e]); hoja.drawImage(img, { x: 0, y: 0, width: h.width * e, height: h.height * e })
    // Capa invisible: permite buscar y copiar el texto dentro del PDF.
    const nombre = hoja.node.newFontDictionary(letra.name, letra.ref)
    for (const p of leido[i]?.palabras ?? []) {
      const t = p.t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/[^\x20-\x7e\xa1-\xff]/g, ''); if (!t) continue
      const cuerpo = Math.max(4, (p.y1 - p.y0) * e * .95), ancho = letra.widthOfTextAtSize(t, cuerpo)
      hoja.pushOperators(L.beginText(), L.setTextRenderingMode(L.TextRenderingMode.Invisible), L.setFontAndSize(nombre, cuerpo), L.setCharacterSqueeze(limitar((p.x1 - p.x0) * e / ancho * 100, 20, 400)),
        L.setTextMatrix(1, 0, 0, 1, p.x0 * e, (h.height - p.y1) * e + cuerpo * .15), L.showText(letra.encodeText(t + ' ')), L.endText())
    }
  }
  const texto = leido.map(x => x.texto).filter(Boolean).join('\n\n')
  return { bytes: await pdf.save(), texto, sinTexto }
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
/** Datos que se pueden proponer con seguridad. El monto, solo si está en dólares: así se carga el gasto. */
export function sugerir(texto: string, hoy: string): { titulo?: string; fecha?: string; valor?: string } {
  const r: ReturnType<typeof sugerir> = {}, plano = texto.replace(/\s+/g, ' ')
  const linea = texto.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).find(l => /^\W*(resoluci[oó]n|disposici[oó]n|decreto|acta|factura|recibo|orden de pago|orden de compra|informe|convenio|contrato|certificado|nota|dictamen)\b/i.test(l) && l.length < 140)
  if (linea) r.titulo = linea.replace(/^\W+/, '').slice(0, 120)
  const fechas: string[] = []
  for (const m of plano.matchAll(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d\d)\b|\b(\d{1,2})[°º]? (?:d[ií]as? del mes )?de ([a-z]+) (?:de|del)(?: año)? (20\d\d)\b/gi)) {
    const mes = m[2] ? +m[2] : MESES.indexOf(m[5].toLowerCase().replace('setiembre', 'septiembre')) + 1, dia = +(m[1] ?? m[4]), a = m[3] ?? m[6], f = `${a}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
    if (mes >= 1 && mes <= 12 && new Date(f + 'T12:00').getDate() === dia && f <= hoy) fechas.push(f)
  }
  if (fechas.length) r.fecha = fechas[0]
  const montos = [...plano.matchAll(/(?:US\$|U\$S|USD|U\$D)\s*(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)(?![\d])/gi)].map(m => { const c = /[.,]\d{2}$/.test(m[1]) ? m[1].slice(-2) : '', e = (c ? m[1].slice(0, -3) : m[1]).replace(/\D/g, ''); return c && c !== '00' ? `${e},${c}` : e })
  if (new Set(montos).size === 1) r.valor = montos[0] // con varios importes distintos no se adivina
  return r
}
