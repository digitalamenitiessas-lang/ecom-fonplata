import qrcode from 'qrcode-generator'

/** Dirección pública de la plataforma. VITE_SITIO la fija cuando exista el dominio definitivo. */
export const SITIO = (import.meta.env.VITE_SITIO || location.origin).replace(/\/$/, '')
export function modulos(texto: string, nivel: 'L' | 'M' = 'M') { const q = qrcode(0, nivel); q.addData(texto); q.make(); const n = q.getModuleCount(); return { n, si: (f: number, c: number) => q.isDark(f, c) } }
/** Trazo con los cuadros oscuros, por tramos horizontales. */
export function trazo(texto: string, nivel?: 'L' | 'M') {
  const { n, si } = modulos(texto, nivel); let d = ''
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (si(f, c)) { let k = c; while (k < n && si(f, k)) k++; d += `M${c} ${f}h${k - c}v1h-${k - c}z`; c = k }
  return { n, d }
}
export function Qr({ texto, t }: { texto: string; t: string }) {
  const { n, d } = trazo(texto); return <svg className="qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={t} shapeRendering="crispEdges"><rect x={-4} y={-4} width={n + 8} height={n + 8} fill="#fff" /><path d={d} fill="#00203a" /></svg>
}
