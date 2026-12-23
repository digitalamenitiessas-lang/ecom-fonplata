import { useState } from 'react'
import { dinero, gestiona, hacer, mensajeError, sb, tabla, useDatos, type Perfil } from '../base'
import { Cargando, Elegir, Falla, Medidor, Panel, Titulo } from '../ui'

export default function Presupuesto({ yo }: { yo: Perfil }) {
  const ed = gestiona(yo.rol); const [e2, setE2] = useState('')
  const { datos: d, error, recargar } = useDatos(async () => { const [c, r, t] = await Promise.all(['componentes', 'rubros', 'desembolsos'].map(x => tabla(x))); return { c, r, t } })
  if (error) return <Falla>{error}</Falla>
  if (!d) return <Cargando />
  const suma = (f: any[], k: string) => f.reduce((a, x) => a + +x[k], 0); const total = suma(d.r, 'monto')
  const de = (id: number) => d.r.filter(r => r.componente_id === id)
  return <><Titulo t="Presupuesto">{dinero(total)} previstos. Los montos por rubro son una estimación orientativa y pueden reasignarse.</Titulo>
    <Panel foco="distribucion" t="Distribución por componente"><div className="partida" role="img" aria-label={d.c.map(c => `${c.nombre}: ${dinero(suma(de(c.id), 'monto'))}`).join('; ')}>{d.c.map(c => { const m = suma(de(c.id), 'monto'); return <i key={c.id} className={'c' + c.id} style={{ flexGrow: m }} title={`${c.nombre}: ${dinero(m)}`}>{Math.round(m / total * 100)}%</i> })}</div>
      <ul className="leyenda">{d.c.map(c => <li key={c.id}><i className={'c' + c.id} />{c.nombre}</li>)}</ul></Panel>
    <Panel foco="ejecucion" t="Ejecución por rubro"><div className="desliza"><table><thead><tr><th>Rubro</th><th className="n">Previsto (US$)</th><th className="n">Ejecutado (US$)</th><th>Avance</th></tr></thead>
      {d.c.map(c => <tbody key={c.id}><tr className="sub" data-foco={`componente:${c.id}`}><th scope="rowgroup"><i className={'punto c' + c.id} />{c.nombre}</th><td className="n">{suma(de(c.id), 'monto').toLocaleString('es-AR')}</td><td className="n">{suma(de(c.id), 'ejecutado').toLocaleString('es-AR')}</td><td /></tr>
        {de(c.id).map(r => <tr key={r.id} data-foco={`rubro:${r.id}`}><td>{r.detalle}</td><td className="n">{(+r.monto).toLocaleString('es-AR')}</td><td className="n">{ed ? <input type="number" min={0} step="0.01" aria-label={`Ejecutado en ${r.detalle}`} defaultValue={+r.ejecutado} onBlur={e => { const v = e.target.value; if (v !== '' && +v !== +r.ejecutado) hacer(sb.from('rubros').update({ ejecutado: +v }).eq('id', r.id)).then(() => { setE2(''); recargar() }, x => setE2(mensajeError(x))) }} /> : (+r.ejecutado).toLocaleString('es-AR')}</td><td><Medidor v={+r.ejecutado} max={+r.monto} etiqueta={r.detalle} /></td></tr>)}</tbody>)}</table></div>{e2 && <Falla>{e2}</Falla>}</Panel>
    <div className="dos">{(['perfil', 'propuesta'] as const).map(v => { const f = d.t.filter(t => t.version === v); return f.length > 0 && <Panel key={v} foco={v} t={v === 'perfil' ? 'Desembolsos según el perfil' : 'Propuesta en revisión'} extra={v === 'propuesta' && (ed ? <label className="tilde"><input type="checkbox" checked={f[0].visible_fonplata} onChange={e => hacer(sb.from('desembolsos').update({ visible_fonplata: e.target.checked }).eq('version', v)).then(recargar, x => setE2(mensajeError(x)))} />Visible para FONPLATA</label> : <small>Sin validar</small>)}>
      <ol className="tramos">{f.map(t => <li key={t.id} data-foco={`desembolso:${t.id}`}><b>{t.pct}%</b><div><strong>{dinero(t.monto)}</strong><small>{t.mes}. {t.condicion}</small></div><Elegir editable={ed && v === 'perfil'} etiqueta={`Estado del tramo ${t.tramo}`} valor={t.estado} opciones={['previsto', 'solicitado', 'recibido']} cambiar={async x => { await hacer(sb.from('desembolsos').update({ estado: x }).eq('id', t.id)); recargar() }} /></li>)}</ol></Panel> })}</div></>
}
