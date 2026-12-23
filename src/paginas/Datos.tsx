import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { fechaHora, gestiona, hacer, num, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Campo, Cargando, Estado, Falla, Formulario, Medidor, Modal, Panel, Titulo, Vacio } from '../ui'

const resumen = (d: Fila) => d.tipo === 'lista' ? (d.filas.length ? `${d.filas.length} ${d.filas.length === 1 ? 'renglón cargado' : 'renglones cargados'}` : '') : d.tipo === 'numero' && d.valor ? num(d.valor) : d.valor

export default function Datos({ yo }: { yo: Perfil }) {
  const { datos, error, recargar } = useDatos(() => tabla('datos', 'orden')); const [id, setId] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const ed = gestiona(yo.rol), listos = datos.filter(d => d.estado === 'completada').length, sel = datos.find(d => d.id === id)
  return <><Titulo t="Datos de ECOM">{ed ? 'Lo que hace falta para responder a FONPLATA. Puede guardar datos parciales y seguir después.' : 'Los completa ECOM para responder a FONPLATA.'}</Titulo>
    {!datos.length ? <Vacio titulo="No hay datos solicitados" /> : <Panel t={`${listos} de ${datos.length} completos`}><Medidor v={listos} max={datos.length} etiqueta="Datos completos" /></Panel>}
    {[...new Set(datos.map(d => d.grupo))].map(g => <Panel key={g} t={g}><ul className="lista grande">{datos.filter(d => d.grupo === g).map(d => <li key={d.id} data-foco={`dato:${d.id}`}>
      <button className="fila" onClick={() => setId(d.id)}><span>{d.titulo}</span><small>{resumen(d) || d.ayuda}</small>{d.actualizado && <small>{d.actualizado_por}, {fechaHora(d.actualizado)}</small>}</button><Estado e={d.estado} /></li>)}</ul></Panel>)}
    {sel && <Editar d={sel} ed={ed} cerrar={() => setId('')} recargar={recargar} />}</>
}
function Editar({ d, ed, cerrar, recargar }: { d: Fila; ed: boolean; cerrar: () => void; recargar: () => void }) {
  const cols = d.columnas as string[]; const [filas, setFilas] = useState<string[][]>(d.filas.length || !ed ? d.filas : [cols.map(() => '')])
  const poner = (i: number, j: number, v: string) => setFilas(filas.map((f, k) => k === i ? cols.map((_, c) => c === j ? v : f[c] ?? '') : f))
  const lista = d.tipo === 'lista' && <><div className="desliza"><table className="carga"><thead><tr>{cols.map(c => <th key={c}>{c}</th>)}{ed && <th><span className="oculto">Quitar</span></th>}</tr></thead><tbody>{filas.map((f, i) => <tr key={i}>{cols.map((c, j) => <td key={c}>{ed ? <input aria-label={`${c}, renglón ${i + 1}`} value={f[j] ?? ''} onChange={x => poner(i, j, x.target.value)} /> : f[j]}</td>)}
    {ed && <td><button type="button" className="icono" aria-label={`Quitar renglón ${i + 1}`} onClick={() => setFilas(filas.filter((_, k) => k !== i))}><Trash2 size={17} /></button></td>}</tr>)}</tbody></table></div>
    {ed && <button type="button" className="enlace" onClick={() => setFilas([...filas, cols.map(() => '')])}><Plus size={16} />Agregar renglón</button>}</>
  return <Modal t={d.titulo} cerrar={cerrar} ancho><p>{d.ayuda}</p>
    {ed ? <Formulario boton="Guardar" enviar={async v => {
      const limpias = filas.map(f => f.map(x => x.trim())).filter(f => f.some(Boolean)), valor = d.tipo === 'numero' ? (v.valor ?? '').replace(/[.\s]/g, '') : (v.valor ?? '').trim()
      if (d.tipo === 'numero' && !/^\d*$/.test(valor)) throw new Error('Escriba solo números, sin decimales.')
      const hay = d.tipo === 'lista' ? limpias.length > 0 : !!valor
      if (v.listo === 'on' && !hay) throw new Error('Cargue el dato antes de marcarlo como completo.')
      await hacer(sb.from('datos').update({ valor, filas: limpias, fuente: v.fuente.trim(), estado: v.listo === 'on' ? 'completada' : hay ? 'en_preparacion' : 'pendiente' }).eq('id', d.id)); recargar(); cerrar() }}>
      {lista || <Campo t="Dato">{d.tipo === 'numero' ? <input name="valor" inputMode="numeric" defaultValue={d.valor} /> : <textarea name="valor" rows={4} maxLength={5000} defaultValue={d.valor} />}</Campo>}
      <Campo t="Fuente" ayuda="Documento, área que lo informó y fecha."><input name="fuente" defaultValue={d.fuente} /></Campo>
      <label className="tilde"><input type="checkbox" name="listo" defaultChecked={d.estado === 'completada'} />Está completo y confirmado</label></Formulario>
      : <>{lista || <p className="texto">{resumen(d) || 'Todavía sin cargar.'}</p>}{d.fuente && <p className="nota">Fuente: {d.fuente}</p>}</>}</Modal>
}
