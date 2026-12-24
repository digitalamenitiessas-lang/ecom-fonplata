// Texto de un informe: secciones con ## y párrafos separados por una línea en blanco. Lo comparten la pantalla y el servidor.
export type Seccion = { titulo: string; texto: string }
export function secciones(cuerpo: string): Seccion[] {
  const r: Seccion[] = []
  for (const linea of cuerpo.replace(/\r/g, '').split('\n')) {
    if (linea.startsWith('## ')) r.push({ titulo: linea.slice(3).trim(), texto: '' })
    else { if (!r.length) { if (!linea.trim()) continue; r.push({ titulo: '', texto: '' }) } r[r.length - 1].texto += linea + '\n' }
  }
  return r.map(s => ({ ...s, texto: s.texto.trim() }))
}
export const unir = (s: Seccion[]) => s.map(x => (x.titulo ? `## ${x.titulo}\n\n` : '') + x.texto.trim()).join('\n\n').trim() + '\n'
/** Párrafos y viñetas, cada uno por separado: es la unidad que se controla contra los datos. */
export const parrafos = (texto: string) => texto.split(/\n\s*\n/).flatMap(b => b.split(/\n(?=- )/)).map(x => x.trim()).filter(Boolean)
export const juntar = (p: string[]) => p.reduce((a, x) => a + (!a ? '' : x.startsWith('- ') && a.split('\n').pop()!.startsWith('- ') ? '\n' : '\n\n') + x, '')
export const vacio = (cuerpo: string) => !secciones(cuerpo).some(s => s.texto)

const PALABRAS: Record<string, number> = Object.fromEntries('dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte'.split(' ').map((p, i) => [p, i + 2]))
Object.assign(PALABRAS, { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, mil: 1000 })
/** Cifras de un texto, con números en letras. «8,3%» y «8,3» son distintas. */
export function cifras(texto: string): { t: string; v: string }[] {
  const r: { t: string; v: string }[] = []
  for (const m of texto.matchAll(/(?<![\p{L}\d])(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)(\s*%|\s+por ciento)?/gu)) {
    const n = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(m[1]) ? m[1].replace(/\./g, '').replace(',', '.') : m[1].replace(',', '.')
    r.push({ t: m[0].trim(), v: Number(n) + (m[2] ? '%' : '') })
  }
  for (const m of texto.matchAll(/(?<!\p{L})\p{L}+(?!\p{L})/gu)) { const v = PALABRAS[m[0].toLowerCase()]; if (v) r.push({ t: m[0], v: String(v) }) }
  return r
}
export type Hecho = { id: string; tema: string; texto: string; ruta?: string; general?: boolean }
export type Control = { p: string; fuentes: Hecho[]; sin: string[]; manual: boolean }
/** Compara cada párrafo con los datos vigentes. Si la IA declaró sus fuentes, solo valen esas; si se editó a mano, vale cualquiera. */
export function controlar(cuerpo: string, hechos: Hecho[], traza: { p: string; f: string[] }[]): Control[] {
  const por = new Map(hechos.map(h => [h.id, h])), de = new Map(traza.map(t => [t.p, t.f]))
  const valores = (l: Hecho[]) => new Set(l.flatMap(h => cifras(h.texto).map(c => c.v))), generales = valores(hechos.filter(h => h.general)), todos = valores(hechos)
  return secciones(cuerpo).flatMap(s => parrafos(s.texto)).map(p => {
    const f = de.get(p), fuentes = (f ?? []).map(i => por.get(i)!).filter(Boolean), propios = valores(fuentes)
    const sin = [...new Set(cifras(p).filter(c => !generales.has(c.v) && !(f ? propios : todos).has(c.v)).map(c => c.t))]
    return { p, fuentes, sin, manual: !f }
  })
}
