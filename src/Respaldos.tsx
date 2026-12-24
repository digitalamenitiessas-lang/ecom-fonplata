import { useState } from 'react'
import { ExternalLink, FileCheck2 } from 'lucide-react'
import { dinero, fecha, gestiona, hacer, mensajeError, num, sb, type Fila, type Perfil } from './base'
import { Campo, Estado, Falla, Formulario, Modal, Vacio } from './ui'

export type Objeto = 'producto' | 'meta' | 'rubro' | 'requisito'
export const hoy = () => new Date().toLocaleDateString('sv')
/** De dónde sale el valor de cada meta. Solo las de «evidencia» admiten respaldos directos. */
export const FUENTE: Record<string, string> = {
  evidencia: 'Suma los respaldos aprobados', certificados: 'Cuenta personas certificadas en la cooperación', referentes: 'Cuenta personas certificadas como referentes', municipios: 'Cuenta municipios con personas certificadas',
  productos: 'Cuenta productos aprobados', pilotos_evaluados: 'Cuenta experiencias evaluadas', pilotos_mejora: 'Cuenta experiencias evaluadas con la mejora comprometida',
}
/** Admite 1.500, 1500,50 y 1500.50. */
const cantidadDe = (s: string) => { const t = s.trim(); return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t) }
export const puedeCargar = (yo: Perfil, o: Objeto) => gestiona(yo.rol) || (yo.rol === 'ialab' && o !== 'rubro')

/** Un respaldo con su revisión. Nadie aprueba lo que cargó. */
export function Respaldo({ e, yo, cambio, de }: { e: Fila; yo: Perfil; cambio: () => void; de?: string }) {
  const [obs, setObs] = useState(false); const [falla, setFalla] = useState(''); const [va, setVa] = useState(false)
  const propio = e.autor === yo.id, revisa = gestiona(yo.rol) && !propio
  const revisar = async (p_aprobar: boolean, p_observacion = '') => { await hacer(sb.rpc('revisar_evidencia', { p_id: e.id, p_aprobar, p_observacion })); cambio() }
  const intentar = (p: () => Promise<unknown>) => { setVa(true); setFalla(''); p().catch(x => setFalla(mensajeError(x))).finally(() => setVa(false)) }
  return <li className="respaldo" data-foco={`evidencia:${e.id}`}><div className="respaldo-t"><div>{de && <small>{de}</small>}<a href={e.enlace} target="_blank" rel="noreferrer">{e.titulo}<ExternalLink size={14} aria-label="Abre en otra pestaña" /></a>
    <small>{e.valor != null && <b>{e.objeto === 'rubro' ? dinero(e.valor) : num(e.valor)}. </b>}{fecha(e.fecha)}. {e.autor_nombre}{e.revisado && `. Revisó ${e.revisado_por}`}</small></div><Estado e={e.estado} /></div>
    {e.detalle && <p className="texto">{e.detalle}</p>}{e.observacion && <p className="nota">Observación: {e.observacion}</p>}{falla && <Falla>{falla}</Falla>}
    {obs ? <Formulario boton="Enviar observación" enviar={async d => { await revisar(false, d.o); setObs(false) }}><Campo t="Qué falta o no corresponde"><textarea name="o" rows={2} required /></Campo></Formulario>
      : <div className="acciones">{revisa && e.estado !== 'aprobado' && <button className="boton sec" disabled={va} onClick={() => intentar(() => revisar(true))}>Aprobar</button>}
        {revisa && e.estado !== 'observado' && <button className="enlace" onClick={() => setObs(true)}>{e.estado === 'aprobado' ? 'Quitar la aprobación' : 'Observar'}</button>}
        {propio && e.estado !== 'aprobado' && <button className="enlace" disabled={va} onClick={() => intentar(async () => { await hacer(sb.from('evidencias').delete().eq('id', e.id)); cambio() })}>Eliminar</button>}
        {propio && e.estado === 'en_revision' && gestiona(yo.rol) && <small>Lo tiene que revisar otra persona de ECOM.</small>}</div>}</li>
}

export function Respaldos({ objeto, id, t, lista, yo, cerrar, cambio }: { objeto: Objeto; id: number; t: string; lista: Fila[]; yo: Perfil; cerrar: () => void; cambio: () => void }) {
  const suyos = lista.filter(e => e.objeto === objeto && e.objeto_id === id), cantidad = objeto === 'meta' || objeto === 'rubro'
  return <Modal t="Respaldos" cerrar={cerrar} ancho><p><b>{t}</b></p>
    {suyos.length ? <ul className="respaldos">{suyos.map(e => <Respaldo key={e.id} e={e} yo={yo} cambio={cambio} />)}</ul> : <Vacio titulo="Todavía no tiene respaldos" />}
    {puedeCargar(yo, objeto) && <><h3>{objeto === 'rubro' ? 'Agregar comprobante' : 'Agregar respaldo'}</h3><Formulario limpiar boton="Enviar a revisión" enviar={async d => {
      const valor = cantidad ? cantidadDe(d.valor) : null
      if (cantidad && !(valor! > 0)) throw new Error('Escriba una cantidad mayor que cero.')
      await hacer(sb.from('evidencias').insert({ objeto, objeto_id: id, titulo: d.titulo.trim(), enlace: d.enlace.trim(), detalle: d.detalle.trim(), fecha: d.fecha, valor })); cambio()
    }}><Campo t="Documento"><input name="titulo" maxLength={200} placeholder={objeto === 'rubro' ? 'Factura, recibo u orden de pago' : 'Acta, informe, resolución o reporte'} required /></Campo>
      <Campo t="Enlace" ayuda="Dirección del archivo en la carpeta compartida. Tiene que empezar con https://"><input name="enlace" type="url" pattern="https://.*" required /></Campo>
      <div className="par"><Campo t="Fecha del documento"><input name="fecha" type="date" defaultValue={hoy()} max={hoy()} required /></Campo>{cantidad && <Campo t={objeto === 'rubro' ? 'Monto en dólares' : 'Cantidad que suma'}><input name="valor" inputMode="decimal" required /></Campo>}</div>
      <Campo t="Detalle" ayuda="Opcional. FONPLATA lo lee cuando se aprueba. No escriba datos personales."><textarea name="detalle" rows={2} maxLength={3000} /></Campo></Formulario></>}</Modal>
}
/** Botón con la cantidad de respaldos aprobados y en revisión. */
export function VerRespaldos({ lista, objeto, id, t, abrir }: { lista: Fila[]; objeto: Objeto; id: number; t: string; abrir: () => void }) {
  const s = lista.filter(e => e.objeto === objeto && e.objeto_id === id), ap = s.filter(e => e.estado === 'aprobado').length, r = s.length - ap
  return <button className="enlace respaldar" aria-label={`Respaldos de ${t}`} onClick={abrir}><FileCheck2 size={15} />{!s.length ? 'Sin respaldo' : [ap && `${ap} ${ap === 1 ? 'aprobado' : 'aprobados'}`, r && `${r} sin aprobar`].filter(Boolean).join(', ')}</button>
}
