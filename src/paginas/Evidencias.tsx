import { useState } from 'react'
import { gestiona, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Cargando, Falla, Medidor, Panel, Titulo, Vacio } from '../ui'
import { Respaldo } from '../Respaldos'
import { useFoco } from '../foco'

const CUAL: Record<string, string> = { producto: 'Producto', meta: 'Meta', rubro: 'Gasto', requisito: 'Requisito de desembolso' }
export default function Evidencias({ yo, cambio }: { yo: Perfil; cambio?: () => void }) {
  const { datos: d, error, recargar } = useDatos(async () => { const [e, p, m, r, q] = await Promise.all([tabla('evidencias', 'creado', false), ...['productos', 'metas', 'rubros', 'requisitos'].map(t => tabla(t))]); return { e, p, m, r, q } }, [], 60000)
  const focos = useFoco(), [f, setF] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  const de = (e: Fila) => { const [l, k] = e.objeto === 'producto' ? [d.p, 'titulo'] : e.objeto === 'meta' ? [d.m, 'indicador'] : e.objeto === 'rubro' ? [d.r, 'detalle'] : [d.q, 'descripcion']; return `${CUAL[e.objeto]}: ${l.find(x => x.id === e.objeto_id)?.[k] ?? ''}` }
  const pedido = d.e.find(e => focos.includes('evidencia:' + e.id)), interno = yo.rol !== 'fonplata', pend = d.e.filter(e => e.estado === 'en_revision').length
  const actual = pedido && !f ? pedido.estado : f || (interno && pend ? 'en_revision' : 'aprobado'), ver = d.e.filter(e => e.estado === actual)
  const con = d.p.filter(p => d.e.some(e => e.objeto === 'producto' && e.objeto_id === p.id && e.estado === 'aprobado')).length
  const listo = () => { recargar(); cambio?.() }
  return <><Titulo t="Evidencias">{interno ? 'Un avance cuenta recién cuando otra persona de ECOM aprueba su respaldo.' : 'Documentos que respaldan los avances informados. Cada uno fue revisado por una persona distinta de quien lo cargó.'}</Titulo>
    <Panel foco="cobertura" t={`${con} de ${d.p.length} productos con respaldo aprobado`}><Medidor v={con} max={d.p.length} etiqueta="Productos con respaldo aprobado" /></Panel>
    {interno && <div className="filtros" role="group" aria-label="Estado">{([['en_revision', 'Por revisar'], ['observado', 'Con observaciones'], ['aprobado', 'Aprobados']] as const).map(([k, t]) => <button key={k} aria-pressed={actual === k} onClick={() => setF(k)}>{t} ({d.e.filter(e => e.estado === k).length})</button>)}</div>}
    <Panel foco="lista">{ver.length ? <ul className="respaldos">{ver.map(e => <Respaldo key={e.id} e={e} de={de(e)} yo={yo} cambio={listo} />)}</ul> : <Vacio titulo={actual === 'en_revision' ? 'No hay respaldos por revisar' : actual === 'observado' ? 'No hay respaldos observados' : 'Todavía no hay respaldos aprobados'}>{interno && <>Se cargan desde <a href="#plan">Plan de trabajo</a>{gestiona(yo.rol) && <> y <a href="#presupuesto">Presupuesto</a></>}.</>}</Vacio>}</Panel></>
}
