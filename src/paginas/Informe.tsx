import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, CircleAlert, CircleCheck, History, Pencil, Printer, RefreshCw, Sparkles } from 'lucide-react'
import { dinero, fecha, fechaHora, gestiona, hacer, mensajeError, num, sb, tabla, useDatos, type Fila, type Perfil } from '../base'
import { Campo, Estado, Falla, Formulario, Modal, Panel } from '../ui'
import { parrafos, secciones, unir, vacio, type Control, type Seccion } from '../../supabase/functions/redactor/texto'
import { Datos, TIPOS, destinos, foto } from './Informes'

async function redactor(cuerpo: Fila): Promise<any> {
  const { data, error } = await sb.functions.invoke('redactor', { body: cuerpo })
  if (error) { const d = await (error as any).context?.json?.().catch(() => null); throw new Error(d?.error || 'No hay conexión con la redacción. Vuelva a intentar.') }
  return data
}
const Linea = ({ t }: { t: string }) => <>{t.replaceAll('US$ ', 'US$\u00a0').split(/\*\*(.+?)\*\*/).map((x, i) => i % 2 ? <b key={i}>{x}</b> : x)}</>
/** Párrafos y viñetas de una sección, con lo que se quiera agregar debajo de cada uno. */
export function Prosa({ texto, pie }: { texto: string; pie?: (p: string) => ReactNode }) {
  const grupos: string[][] = []
  for (const p of parrafos(texto)) { const u = grupos.at(-1); if (p.startsWith('- ') && u?.[0].startsWith('- ')) u.push(p); else grupos.push([p]) }
  return <div className="prosa">{grupos.map((g, i) => g[0].startsWith('- ') ? <ul key={i}>{g.map((p, j) => <li key={j}><Linea t={p.slice(2)} />{pie?.(p)}</li>)}</ul> : <div key={i}><p><Linea t={g[0]} /></p>{pie?.(g[0])}</div>)}</div>
}
function Cifras({ d }: { d: Fila }) {
  const s = (l: Fila[], k: string) => l.reduce((a, x) => a + +x[k], 0), c: [string, string, string][] = []
  if (d.componentes) c.push(['Productos aprobados', num(s(d.componentes, 'aprob')), `de ${num(s(d.componentes, 'prod'))}`])
  if (d.metas) c.push(['Metas cumplidas', num(d.metas.filter((m: Fila) => m.a >= m.o).length), `de ${d.metas.length}`])
  if (d.ediciones) c.push(['Personas inscriptas', num(s(d.ediciones, 'p')), `en ${d.ediciones.length} ediciones`], ['Certificados', num(d.ediciones.reduce((a: number, e: Fila) => a + (e.cert ?? 0), 0)), 'emitidos'])
  if (d.rubros) c.push(['Presupuesto ejecutado', dinero(s(d.rubros, 'e')), `de ${num(s(d.rubros, 'm'))}`])
  return c.length ? <dl className="cifras">{c.map(([t, v, x]) => <div key={t}><dt>{t}</dt><dd>{v}<small>{x}</small></dd></div>)}</dl> : null
}
const PASOS = ['Reunir los datos', 'Redactar', 'Revisar el texto', 'Controlar las cifras']
const RAPIDOS = ['Más breve', 'Más claro', 'Más detalle', 'Empezar por la conclusión']

export default function Informe({ i, yo, recargar }: { i: Fila; yo: Perfil; recargar: () => void }) {
  const puede = i.estado === 'borrador' && (gestiona(yo.rol) || i.autor === yo.id)
  const [cuerpo, setCuerpo] = useState(i.cuerpo as string), [falla, setFalla] = useState(''), [aviso, setAviso] = useState('')
  const [control, setControl] = useState<Control[] | null>(null), [sinControl, setSinControl] = useState(''), [paso, setPaso] = useState(-1)
  const [abre, setAbre] = useState<'' | 'redactar' | 'versiones' | 'presentar'>(''), [edita, setEdita] = useState(-1), [pide, setPide] = useState(-1)
  const [resp, setResp] = useState<Record<string, string>>({}), hoja = useRef<HTMLElement>(null)
  const ac = useDatos(() => tabla('informe_acuses', 'creado', true, ['informe_id', i.id]), [i.id])
  const red = useDatos(async () => puede ? tabla('informe_redacciones', 'creado', false, ['informe_id', i.id]) : [], [i.id]), ultima = red.datos?.find(r => r.alcance === 'completo')
  const lista = secciones(cuerpo), sinTexto = vacio(cuerpo), trabaja = paso >= 0
  const revisarCifras = async (c: string) => { setSinControl(''); if (vacio(c)) return setControl([]); try { setControl((await redactor({ accion: 'controlar', informe: i.id, cuerpo: c })).control) } catch (x) { setControl(null); setSinControl(mensajeError(x)) } }
  useEffect(() => { if (puede) revisarCifras(i.cuerpo) }, [])
  useEffect(() => { if (!trabaja) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [trabaja])
  const guardar = async (v: Fila) => { const r = await hacer(sb.from('informes').update(v).eq('id', i.id).select()); if (!r?.length) throw new Error('El informe ya no se puede modificar.'); recargar() }
  const poner = async (c: string) => { await guardar({ cuerpo: c }); setCuerpo(c); setFalla(''); await revisarCifras(c) }
  const cambiar = (k: number, texto: string, titulo = lista[k].titulo) => poner(unir(lista.map((s, j): Seccion => j === k ? { titulo, texto } : s)))
  const intentar = (p: Promise<unknown>) => { setFalla(''); p.catch(x => setFalla(mensajeError(x))) }

  const revisar = async (id: string) => { setPaso(2); const f = await redactor({ accion: 'revisar', informe: i.id, redaccion: id }); setPaso(3); await guardar({ cuerpo: f.cuerpo }); setCuerpo(f.cuerpo); setControl(f.control); setAviso('El informe está redactado. Léalo completo antes de presentarlo.') }
  async function redactar(d: Record<string, string>) {
    setAbre(''); setFalla(''); setAviso(''); setPaso(0)
    try {
      await guardar({ desde: d.desde || null, hasta: d.hasta || null, datos: await foto(i.tipo) }); setPaso(1)
      const b = await redactor({ accion: 'redactar', informe: i.id, extension: d.extension, notas: d.notas })
      await guardar({ cuerpo: b.cuerpo }); setCuerpo(b.cuerpo); setControl(b.control)
      try { await revisar(b.id) } catch (x) { setFalla(`El texto se redactó, pero no se completó la revisión. ${mensajeError(x)}`) }
      setResp({}); hoja.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    } catch (x) { setFalla(mensajeError(x)) } finally { setPaso(-1); red.recargar() }
  }
  const mal = control?.filter(c => c.sin.length) ?? [], sinFuente = control?.filter(c => !c.sin.length && !c.manual && !c.fuentes.length) ?? [], manual = control?.filter(c => c.manual).length ?? 0
  const formulario = () => <Formulario boton="Redactar informe" enviar={redactar}>
    <div className="par"><Campo t="Desde"><input name="desde" type="date" defaultValue={i.desde ?? ''} /></Campo><Campo t="Hasta"><input name="hasta" type="date" defaultValue={i.hasta ?? ''} /></Campo></div>
    <Campo t="Extensión"><select name="extension" defaultValue="completo"><option value="completo">Completa, dos o tres páginas</option><option value="ejecutivo">Ejecutiva, una página</option></select></Campo>
    <Campo t="Qué tiene que saber la IA" ayuda="Opcional. Causas de una demora, medidas tomadas o qué conviene destacar. No escriba datos personales."><textarea name="notas" rows={4} maxLength={6000} defaultValue={ultima?.notas ?? ''} /></Campo>
    {i.para_fonplata && <p className="nota">El informe es para FONPLATA: la IA no recibe pendientes ni decisiones internas. Lo que escriba arriba sí puede aparecer en el texto.</p>}</Formulario>
  const pie = (p: string) => {
    const c = control?.find(x => x.p === p); if (!c) return null
    if (c.sin.length) return <p className="sin-fuente solo-pantalla"><CircleAlert size={16} />Sin respaldo en los datos: {c.sin.join(', ')}</p>
    return c.fuentes.length ? <details className="fuentes solo-pantalla"><summary>{c.fuentes.length === 1 ? '1 fuente' : `${c.fuentes.length} fuentes`}</summary><ul>{c.fuentes.map(f => <li key={f.id}>{f.ruta ? <a href={'#' + f.ruta} target="_blank" rel="noreferrer">{f.texto}</a> : f.texto}{f.tema === 'aporte del equipo' && ' (aporte del equipo, sin respaldo documental)'}</li>)}</ul></details> : null
  }

  return <><div className="barra"><a className="enlace" href="#informes"><ArrowLeft size={16} />Informes</a><div className="acciones"><Estado e={i.estado} /><button className="boton sec" onClick={() => print()}><Printer size={16} />Imprimir o guardar PDF</button>
      {puede && <><button className="boton sec" disabled={trabaja} onClick={() => intentar(foto(i.tipo).then(async datos => { await guardar({ datos }); await revisarCifras(cuerpo); setAviso('Datos actualizados. El control marca las cifras del texto que quedaron viejas.') }))}><RefreshCw size={16} />Actualizar datos</button><button className="boton sec" onClick={() => setAbre('versiones')}><History size={16} />Versiones</button><button className="boton" disabled={trabaja || sinTexto} onClick={() => { setAbre('presentar'); revisarCifras(cuerpo) }}>Presentar</button></>}</div></div>
    {falla && <Falla>{falla}</Falla>}{aviso && !falla && <p className="nota" role="status">{aviso}</p>}
    {puede && <div className="solo-pantalla taller">
      {trabaja ? <Panel t="Redactando el informe"><ol className="pasos" role="status">{PASOS.map((t, k) => <li key={t} className={k < paso ? 'hecho' : k === paso ? 'ahora' : ''} aria-current={k === paso ? 'step' : undefined}>{t}</li>)}</ol><p className="nota">Suele demorar entre dos y cuatro minutos. No cierre esta pantalla.</p></Panel>
        : sinTexto ? <Panel t="Redactar con IA" foco="redaccion"><p>Escribe el informe con los datos de la plataforma, lo revisa y controla cada cifra. Después puede corregirlo todo.</p>{formulario()}</Panel>
        : <Panel t="Control de cifras" foco="control" extra={<button className="boton sec" onClick={() => setAbre('redactar')}><Sparkles size={16} />Volver a redactar</button>}>
            {sinControl ? <p>No se pudieron controlar las cifras. {sinControl}</p> : !control ? <p className="nota">Controlando</p> : mal.length ? <><p><b>{mal.length === 1 ? 'Un párrafo tiene' : `${mal.length} párrafos tienen`} cifras que no están en los datos.</b> Corríjalas o confirme de dónde salen.</p><ul className="notas">{mal.map(c => <li key={c.p}><b>{c.sin.join(', ')}</b>: {c.p.slice(0, 140)}{c.p.length > 140 && '…'}</li>)}</ul></> : <p className="control-bien"><CircleCheck size={18} />Todas las cifras del texto coinciden con los datos vigentes.</p>}
            {(sinFuente.length > 0 || manual > 0) && <p className="nota">{sinFuente.length > 0 && `Párrafos sin fuente citada: ${sinFuente.length}. `}{manual > 0 && `Párrafos escritos o corregidos a mano: ${manual}. En ellos el control solo verifica que la cifra exista en los datos.`}</p>}
            {ultima && !ultima.revisada && ultima.cuerpo === cuerpo && <button className="enlace" onClick={() => { setFalla(''); revisar(ultima.id).catch(x => setFalla(mensajeError(x))).finally(() => { setPaso(-1); red.recargar() }) }}>Completar la revisión con IA</button>}
            {ultima?.cambios?.length > 0 && <details className="fuentes"><summary>Qué corrigió la revisión</summary><ul>{ultima!.cambios.map((c: string, k: number) => <li key={k}>{c}</li>)}</ul></details>}</Panel>}
      {!trabaja && !sinTexto && ultima?.faltan?.length > 0 && <Panel foco="faltan"><details className="mejorar"><summary>Para mejorar el informe: {ultima!.faltan.length === 1 ? 'una pregunta' : `${ultima!.faltan.length} preguntas`}</summary><p>Son datos que la plataforma no tiene. Responda los que sepa.</p><Formulario boton="Redactar con estas respuestas" enviar={async () => {
        const r = ultima!.faltan.filter((x: Fila) => resp[x.pregunta]?.trim()); if (!r.length) throw new Error('Responda al menos una pregunta.')
        await redactar({ desde: i.desde ?? '', hasta: i.hasta ?? '', extension: cuerpo.length < 3200 ? 'ejecutivo' : 'completo', notas: [ultima!.notas, ...r.map((x: Fila) => `${x.pregunta} ${resp[x.pregunta].trim().replace(/\n+/g, ' ')}`)].filter(Boolean).join('\n') })
      }}>{ultima!.faltan.map((x: Fila) => <Campo key={x.pregunta} t={x.pregunta} ayuda={x.para}><textarea rows={2} maxLength={1000} value={resp[x.pregunta] ?? ''} onChange={e => setResp({ ...resp, [x.pregunta]: e.target.value })} /></Campo>)}</Formulario></details></Panel>}
    </div>}
    <article className="hoja" ref={hoja}><header><img src="/logos/ecom-color.png" alt="ECOM" /><img src="/logos/fonplata.png" alt="FONPLATA, Banco de Desarrollo" /><img src="/logos/ialab.svg" alt="UBA IALAB" /></header>
      <h1>{i.titulo}</h1><p className="nota">{TIPOS[i.tipo][0]}{i.periodo && `, ${i.periodo}`}. {i.desde && i.hasta && `Del ${fecha(i.desde)} al ${fecha(i.hasta)}. `}{i.autor_nombre}. {i.presentado ? `Presentado el ${fecha(i.presentado)}` : 'Borrador sin presentar'}.</p>
      <Cifras d={i.datos} />
      {lista.map((s, k) => (s.texto || puede) && <section key={k} className={s.texto ? '' : 'solo-pantalla'}>
        {edita === k ? <Formulario boton="Guardar sección" enviar={async d => { await cambiar(k, d.texto.trim().replace(/^## /gm, ''), d.titulo.replace(/\n/g, ' ').trim()); setEdita(-1) }}><Campo t="Título"><input name="titulo" defaultValue={s.titulo} required={!!s.titulo} /></Campo><Campo t="Texto" ayuda="Deje una línea en blanco entre párrafos. Una línea que empieza con «- » es una viñeta."><textarea name="texto" rows={Math.min(22, 6 + Math.round(s.texto.length / 90))} defaultValue={s.texto} autoFocus /></Campo><button type="button" className="enlace" onClick={() => setEdita(-1)}>Cancelar</button></Formulario>
          : <><div className="seccion-t">{s.titulo && <h2>{s.titulo}</h2>}{puede && !trabaja && <span className="solo-pantalla"><button className="enlace" aria-label={`Editar ${s.titulo}`} onClick={() => setEdita(k)}><Pencil size={15} />Editar</button><button className="enlace" aria-label={`Pedir un cambio en ${s.titulo}`} onClick={() => setPide(k)}><Sparkles size={15} />Pedir un cambio</button></span>}</div>
            {s.texto ? <Prosa texto={s.texto} pie={puede ? pie : undefined} /> : <p className="nota">Sin texto. No sale en el informe presentado.</p>}</>}</section>)}
      {i.datos.al && <h2 className="anexo">Datos del informe</h2>}<Datos d={i.datos} />{i.datos.al && <p className="nota">Datos de la plataforma al {fechaHora(i.datos.al)}.</p>}</article>
    {i.estado === 'presentado' && <Panel t="Recepción" className="solo-pantalla"><ul className="notas">{ac.datos?.map(a => <li key={a.id}><Estado e={a.resultado} /> <small>{a.autor_nombre}, {fechaHora(a.creado)}</small>{a.comentario && <p className="texto">{a.comentario}</p>}</li>)}</ul>{!ac.datos?.length && i.autor === yo.id && <p className="nota">Todavía nadie acusó recibo.</p>}
      {i.autor !== yo.id && <Formulario limpiar boton="Enviar" enviar={async d => { if (d.r === 'observado' && !d.c.trim()) throw new Error('Escriba qué observa.'); await hacer(sb.from('informe_acuses').insert({ informe_id: i.id, resultado: d.r, comentario: d.c })); ac.recargar() }}><Campo t="Respuesta"><select name="r"><option value="recibido">Acusar recibo</option><option value="aprobado">Aprobar</option><option value="observado">Hacer observaciones</option></select></Campo><Campo t="Comentario"><textarea name="c" rows={3} /></Campo></Formulario>}</Panel>}
    {abre === 'redactar' && <Modal t="Volver a redactar" cerrar={() => setAbre('')}><p>Reemplaza todo el texto. El actual queda guardado en Versiones.</p>{formulario()}</Modal>}
    {abre === 'versiones' && <Versiones i={i} cerrar={() => setAbre('')} usar={async c => { await poner(c); setAbre(''); setAviso('Se recuperó la versión elegida.') }} />}
    {pide >= 0 && lista[pide] && <Cambio s={lista[pide]} i={i} cerrar={() => setPide(-1)} usar={async t => { await cambiar(pide, t); setPide(-1); red.recargar() }} />}
    {abre === 'presentar' && <Modal t="Presentar informe" cerrar={() => setAbre('')}><p>Lo van a poder leer: {destinos(i)}. Después de presentarlo no se puede modificar.</p>
      {!sinControl && !control ? <p className="nota">Controlando las cifras</p> : <Formulario boton="Presentar informe" enviar={async d => { if ((mal.length || sinControl) && d.ok !== 'on') throw new Error('Marque la casilla para confirmar las cifras.'); await guardar({ cuerpo, estado: 'presentado' }); setAbre('') }}>
        {mal.length || sinControl ? <><p className="sin-fuente"><CircleAlert size={16} />{sinControl ? 'No se pudieron controlar las cifras.' : `Sin respaldo en los datos: ${[...new Set(mal.flatMap(c => c.sin))].join(', ')}`}</p><label className="tilde"><input type="checkbox" name="ok" />Las revisé y son correctas</label></> : <p className="control-bien"><CircleCheck size={18} />Las cifras coinciden con los datos vigentes.</p>}</Formulario>}</Modal>}</>
}
function Cambio({ s, i, cerrar, usar }: { s: Seccion; i: Fila; cerrar: () => void; usar: (t: string) => Promise<void> }) {
  const [r, setR] = useState<Fila>(), [pedido, setPedido] = useState('')
  const sin = r?.control.flatMap((c: Control) => c.sin) ?? []
  return <Modal t={s.titulo || 'Pedir un cambio'} cerrar={cerrar} ancho>
    <Formulario boton={r ? 'Pedir otro cambio' : 'Pedir el cambio'} espera="Escribiendo, puede demorar un minuto" enviar={async () => { setR(await redactor({ accion: 'seccion', informe: i.id, titulo: s.titulo, texto: r?.cuerpo ?? s.texto, pedido })) }}>
      <div className="filtros" role="group" aria-label="Pedidos frecuentes">{RAPIDOS.map(t => <button key={t} type="button" aria-pressed={pedido === t} onClick={() => setPedido(t)}>{t}</button>)}</div>
      <Campo t="Qué quiere cambiar" ayuda="También puede agregar información. No escriba datos personales."><textarea rows={3} maxLength={1500} value={pedido} onChange={e => setPedido(e.target.value)} required /></Campo></Formulario>
    {r && <><h3>Texto propuesto</h3>{r.aviso && <p className="sin-fuente"><CircleAlert size={16} />{r.aviso}</p>}<div className="propuesta"><Prosa texto={r.cuerpo} /></div>{sin.length > 0 && <p className="sin-fuente"><CircleAlert size={16} />Sin respaldo en los datos: {sin.join(', ')}</p>}
      <Formulario boton="Usar este texto" enviar={() => usar(r.cuerpo)}>{null}</Formulario></>}
    <details className="fuentes"><summary>Texto actual</summary><Prosa texto={s.texto} /></details></Modal>
}
function Versiones({ i, cerrar, usar }: { i: Fila; cerrar: () => void; usar: (c: string) => Promise<void> }) {
  const { datos, error } = useDatos(() => tabla('informe_versiones', 'creado', false, ['informe_id', i.id]), [i.id]), l = datos?.filter(v => !vacio(v.cuerpo))
  return <Modal t="Versiones anteriores" cerrar={cerrar} ancho>{error && <Falla>{error}</Falla>}{l && !l.length && <p className="nota">Todavía no hay versiones anteriores.</p>}
    {l?.map(v => <details key={v.id} className="fuentes"><summary>Reemplazada el {fechaHora(v.creado)}{v.autor_nombre && ` por ${v.autor_nombre}`}</summary>{secciones(v.cuerpo).filter(s => s.texto).map((s, k) => <section key={k}><h3>{s.titulo}</h3><Prosa texto={s.texto} /></section>)}<Formulario boton="Recuperar esta versión" enviar={() => usar(v.cuerpo)}>{null}</Formulario></details>)}</Modal>
}
