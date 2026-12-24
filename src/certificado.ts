// Arma los certificados en PDF en el navegador, uno por hoja.
import { hacer, sb, type Fila } from './base'
import { SITIO, trazo } from './qr'

const png = async (ruta: string, ancho = 900) => {
  const i = new Image(); i.src = ruta; await i.decode()
  const c = document.createElement('canvas'); c.width = ancho; c.height = Math.round(ancho * (i.naturalHeight || 146) / (i.naturalWidth || 516)); c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/png')
}
const larga = (f: string) => new Date(f + 'T12:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })
const grupos = (c: string) => c.match(/.{1,4}/g)!.join('-')

export async function certificados(lista: Fila[]) {
  const [L, { default: fontkit }] = await Promise.all([import('pdf-lib'), import('@pdf-lib/fontkit')])
  const pdf = await L.PDFDocument.create(); pdf.registerFontkit(fontkit); pdf.setTitle(lista.length === 1 ? `Certificado ${lista[0].numero}` : 'Certificados'); pdf.setLanguage('es-AR')
  const letra = await pdf.embedFont(await (await fetch('/urbanist.ttf')).arrayBuffer(), { subset: true })
  const [ecom, ialab, fonplata] = await Promise.all((['/logos/ecom-color.png', '/logos/ialab.svg', '/logos/fonplata.png']).map(async r => pdf.embedPng(await png(r))))
  const c = (h: string) => L.rgb(...([1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number])), noche = c('#00203a'), fucsia = c('#c91475'), gris = c('#4f6780'), W = 842, H = 595
  for (const d of lista) {
    const p = pdf.addPage([W, H]), X = 84
    const texto = (t: string, x: number, y: number, n: number, color = noche) => p.drawText(t, { x, y, size: n, font: letra, color })
    /** Escribe en varias líneas y devuelve la altura siguiente. */
    const parrafo = (t: string, x: number, y: number, n: number, ancho: number, color = noche, alto = 1.4) => { let l = ''; for (const w of t.split(' ')) { const k = l ? l + ' ' + w : w; if (l && letra.widthOfTextAtSize(k, n) > ancho) { texto(l, x, y, n, color); y -= n * alto; l = w } else l = k } texto(l, x, y, n, color); return y - n * alto }
    p.drawRectangle({ x: 0, y: 0, width: 34, height: H, color: noche }); for (const [i, w] of [34, 26, 34].entries()) p.drawRectangle({ x: 0, y: H - 74 - i * 16, width: w, height: 8, color: fucsia })
    // FONPLATA figura solo en los cursos de la cooperación: los anteriores no son parte de ella.
    let x = X; for (const [im, h] of [[ecom, 27], [ialab, 34], [fonplata, 36]] as [typeof ecom, number][]) { if (im === fonplata && d.programa === 'antecedente') continue; const w = im.width / im.height * h; p.drawImage(im, { x, y: H - 78 - h / 2, width: w, height: h }); x += w + 34 }
    texto('Certificado', X, 432, 40); texto('Se deja constancia de que', X, 396, 14, gris)
    let n = 32; while (n > 16 && letra.widthOfTextAtSize(d.nombre, n) > W - X - 60) n--
    texto(d.nombre, X, 354, n, fucsia); if (d.dni) texto(`DNI ${Number(d.dni).toLocaleString('es-AR')}`, X, 332, 13, gris)
    const y = parrafo(`${d.aprobo ? 'aprobó' : 'completó'} el curso «${d.curso}», sede ${d.sede}, de ${d.encuentros} encuentros${d.horas ? ` y ${d.horas} horas` : ''}.`, X, 298, 17, W - X - 60)
    texto(`Emitido el ${larga(d.fecha)}.`, X, y - 4, 13, gris)
    // Firmas
    const firmas = String(d.firmas || '').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 3)
    firmas.forEach((f, i) => { const [nombre, ...cargo] = f.split(','), a = X + i * 178; p.drawLine({ start: { x: a, y: 104 }, end: { x: a + 158, y: 104 }, thickness: .8, color: noche }); const s = parrafo(nombre.trim(), a, 89, 11, 158, noche, 1.25); if (cargo.length) parrafo(cargo.join(',').trim(), a, s, 9.5, 158, gris, 1.25) })
    // Verificación
    const dir = `${SITIO}/#verificar/${d.codigo}`, q = trazo(dir), lado = 92, qx = W - 60 - lado, qy = 84
    p.drawSvgPath(q.d, { x: qx, y: qy + lado, scale: lado / q.n, color: noche })
    const dcha = (t: string, yy: number, s: number, col = gris) => texto(t, W - 60 - letra.widthOfTextAtSize(t, s), yy, s, col)
    dcha(`Número ${d.numero}`, 66, 10, noche); dcha(`Código ${grupos(d.codigo)}`, 53, 9); dcha('Escanee para verificar', 41, 9)
  }
  return pdf.save()
}
export async function bajarCertificados(args: { p_edicion?: string; p_id?: string }) {
  const lista = await hacer(sb.rpc('datos_certificados', args)) as Fila[]; if (!lista.length) throw new Error('No hay certificados emitidos.')
  return descargar(await certificados(lista), lista.length === 1 ? `certificado-${lista[0].numero}.pdf` : `certificados-${args.p_edicion}.pdf`)
}
function descargar(b: Uint8Array, nombre: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b as BlobPart], { type: 'application/pdf' })); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
