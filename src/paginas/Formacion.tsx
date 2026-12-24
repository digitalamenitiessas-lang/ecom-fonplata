import { useEffect, useState } from 'react'
import { Award, Download, Plus, QrCode, Search, Upload } from 'lucide-react'
import { conDato, fecha, gestiona, hacer, mensajeError, num, rpc, sb, useDatos, type Edicion, type Fila, type Perfil } from '../base'
import { BarrasH, Campo, Cargando, Columnas, Estado, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'
import { useFoco } from '../foco'
import AsistenciaQR from '../AsistenciaQR'
import { BajarCertificado } from './MiCurso'

export const PROGRAMA: Record<string, string> = { antecedente: 'Antecedente, no suma a las metas', cooperacion: 'Formación de la cooperación', referentes: 'Formación de referentes de IA' }
const csv = (v: any) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replaceAll('"', '""')}"` }

export default function Formacion({ yo }: { yo: Perfil }) {
  const { datos: eds, error, recargar } = useDatos(() => rpc('resumen_ediciones') as Promise<Edicion[]>); const [id, setId] = useState(''); const [nueva, setNueva] = useState(false); const [qr, setQr] = useState(false), [vista, setVista] = useState(0); const [e2, setE2] = useState('')
  const focos = useFoco(); useEffect(() => { const x = focos.find(f => f.includes(':')); if (x) setId(x.split(':')[1]) }, [focos])
  if (error) return <Falla>{error}</Falla>
  if (!eds) return <Cargando />
  const ed = gestiona(yo.rol), e = eds.find(x => x.id === id) ?? eds[0]
  const guardar = (v: Fila) => hacer(sb.from('ediciones').update(v).eq('id', e.id)).then(() => { setE2(''); recargar() }, x => setE2(mensajeError(x)))
  const minimo = e ? Math.ceil(e.umbral * e.sesiones.length - 1e-9) : 0
  return <><Titulo t="Formación" acciones={ed && <button className="boton" onClick={() => setNueva(true)}><Plus size={17} />Nueva edición</button>}>{yo.rol === 'fonplata' ? 'Alcance y asistencia de cada edición, sin datos personales.' : 'Inscriptos, asistencia y alcance territorial de cada edición.'}</Titulo>
    {!e ? <Vacio titulo="No hay ediciones cargadas" /> : <>
      <div className="filtros" role="group" aria-label="Edición">{eds.map(x => <button key={x.id} aria-pressed={x.id === e.id} onClick={() => setId(x.id)}>{x.sede}</button>)}</div>
      <Panel foco={`edicion:${e.id}`} t={e.nombre} extra={<Estado e={e.estado} />}>
        <dl className="cifras"><div><dt>Personas</dt><dd>{num(e.personas)}</dd></div>{e.sesiones.length > 0 && <><div><dt>Encuentros</dt><dd>{e.sesiones.length}</dd></div><div><dt>Cumplen la asistencia mínima</dt><dd>{num(e.cumplen)}<small> ({Math.round(e.cumplen / Math.max(1, e.personas) * 100)}%)</small></dd></div></>}
          {(e.certificados > 0 || e.programa !== 'antecedente') && <div><dt>Certificados</dt><dd>{num(e.certificados)}</dd></div>}
          {yo.rol !== 'fonplata' && <div><dt>Registros a verificar</dt><dd>{num(e.verificar)}</dd></div>}</dl>
        <p className="nota">{PROGRAMA[e.programa]}.{e.nota_minima != null && ` Para certificar hace falta una nota de ${num(e.nota_minima)} o más.`}{e.programa !== 'antecedente' && e.sin_municipio > 0 && yo.rol !== 'fonplata' && ` Personas sin un municipio reconocido: ${num(e.sin_municipio)}. No suman al alcance territorial.`}</p>{e.nota && <p className="nota">{e.nota}</p>}
        {ed && <div className="controles"><Campo t="Asistencia mínima"><select value={e.umbral} onChange={x => guardar({ umbral: +x.target.value })}>{[0.6, 0.7, 0.75, 0.8, 0.9, 1].map(u => <option key={u} value={u}>{u * 100}%</option>)}</select></Campo>
          <Campo t="Nota mínima"><select value={e.nota_minima ?? ''} onChange={x => guardar({ nota_minima: x.target.value ? +x.target.value : null })}><option value="">Sin evaluación</option>{[4, 5, 6, 7, 8, 9, 10].map(n => <option key={n} value={n}>{n}</option>)}</select></Campo>
          <Campo t="Suma a las metas"><select value={e.programa} onChange={x => guardar({ programa: x.target.value })}>{Object.entries(PROGRAMA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
          <Campo t="Estado"><select value={e.estado} onChange={x => guardar({ estado: x.target.value })}><option value="convocatoria">En convocatoria</option><option value="en_curso">En curso</option><option value="finalizada">Finalizada</option></select></Campo>
          <Formulario limpiar boton="Agregar fecha" className="linea" enviar={async d => { if (e.sesiones.includes(d.f)) throw new Error('Esa fecha ya está cargada.'); if (e.sesiones.length && d.f < e.sesiones.at(-1)!) throw new Error('Cargue las fechas en orden: tiene que ser posterior al último encuentro.'); await hacer(sb.from('ediciones').update({ sesiones: [...e.sesiones, d.f] }).eq('id', e.id)); recargar() }}><Campo t="Nuevo encuentro"><input name="f" type="date" required /></Campo></Formulario></div>}
        {yo.rol !== 'fonplata' && e.estado !== 'finalizada' && <button className="boton sec" data-foco={`qr:${e.id}`} onClick={() => setQr(true)}><QrCode size={17} />Tomar asistencia con QR</button>}
        {e2 && <Falla>{e2}</Falla>}</Panel>
      {e.sesiones.length > 0 && <div className="dos"><Panel foco={`asistencia:${e.id}`} t="Asistentes por encuentro"><Columnas datos={e.sesiones.map((s, i) => ({ n: fecha(s).replace(/ (de )?\d{4}$/, ''), det: `Encuentro del ${fecha(s)}`, c: e.por_sesion[i + 1] ?? 0 }))} /></Panel>
        <Panel foco={`cantidad:${e.id}`} t="Personas según encuentros asistidos"><Columnas resaltar={i => i >= minimo} datos={Array.from({ length: e.sesiones.length + 1 }, (_, i) => ({ n: String(i), det: `Asistieron a ${i} encuentros`, c: e.por_cantidad[i] ?? 0 }))} /><p className="nota">En color pleno, quienes alcanzan el mínimo de {minimo} encuentros.</p></Panel></div>}
      <div className="dos">{([['Municipio de origen', e.municipios, 'municipios'], ['Organismo', e.entidades, 'organismos']] as const).map(([t, l, k]) => { const con = conDato(l, e.personas), sin = l.find(x => x.n === 'Sin dato')?.c ?? 0; return <Panel key={t} foco={`${k}:${e.id}`} t={t} extra={<small>{con.length ? `${con.length} en total` : ''}</small>}>{con.length ? <BarrasH datos={con} /> : <Vacio titulo="Dato no registrado">Falta en {num(sin)} de {num(e.personas)} personas.</Vacio>}{sin > 0 && con.length > 0 && <p className="nota">{sin} personas sin este dato.</p>}</Panel> })}</div>
      {yo.rol !== 'fonplata' && <Nomina key={e.id + vista} e={e} ed={ed} cambio={recargar} />}</>}
    {qr && e && <AsistenciaQR e={e} cerrar={() => { setQr(false); setVista(v => v + 1); recargar() }} />}
    {nueva && <Modal t="Nueva edición" cerrar={() => setNueva(false)}><Formulario boton="Crear edición" enviar={async d => { const nid = `${d.anio}-${d.sede.normalize('NFD').replace(/[^\w ]/g, '').trim().toLowerCase().replace(/\s+/g, '-')}`; await hacer(sb.from('ediciones').insert({ id: nid, nombre: d.nombre, sede: d.sede, programa: d.programa })); setNueva(false); setId(nid); recargar() }}>
      <Campo t="Nombre del curso"><input name="nombre" required /></Campo><Campo t="Sede"><input name="sede" required /></Campo><Campo t="Suma a las metas"><select name="programa" defaultValue="cooperacion">{Object.entries(PROGRAMA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo><Campo t="Año"><input name="anio" type="number" min={2026} max={2040} defaultValue={new Date().getFullYear()} required /></Campo></Formulario></Modal>}</>
}

/** Lo que figura en el certificado además de los datos del curso. */
function DatosCertificado({ id }: { id: string }) {
  const { datos, error } = useDatos(() => hacer(sb.from('ediciones').select('horas,firmas').eq('id', id)) as Promise<Fila[]>, [id])
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  return <><Campo t="Horas del curso" ayuda="Opcional. Figura en el certificado."><input name="horas" type="number" min={1} max={2000} defaultValue={datos[0]?.horas ?? ''} /></Campo>
    <Campo t="Quiénes firman" ayuda="Hasta tres, una persona por línea: nombre, cargo. Se imprime el espacio para la firma."><textarea name="firmas" rows={3} maxLength={600} defaultValue={datos[0]?.firmas ?? ''} /></Campo></>
}

function Nomina({ e, ed, cambio }: { e: Edicion; ed: boolean; cambio: () => void }) {
  const { datos, error, recargar } = useDatos(() => rpc('nomina', { p_edicion: e.id }) as Promise<Fila[]>, [e.id]); const [q, setQ] = useState(''); const [f, setF] = useState('todos'); const [n, setN] = useState(50); const [alta, setAlta] = useState(false); const [certifica, setCertifica] = useState(false); const [planilla, setPlanilla] = useState(false); const [aviso, setAviso] = useState(''); const [e2, setE2] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const minimo = Math.ceil(e.umbral * e.sesiones.length - 1e-9), limpio = (s: any) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const vis = datos.filter(p => (f === 'todos' || (f === 'verificar' ? p.verificar : f === 'certificadas' ? !!p.certificado : f === 'cumplen' ? p.sesiones.length >= minimo : p.sesiones.length < minimo)) && limpio([p.nombre, p.dni, p.municipio, p.entidad].join(' ')).includes(limpio(q)))
  const marcar = (p: Fila, s: number) => { const si = p.sesiones.includes(s); hacer(si ? sb.from('asistencias').delete().eq('inscripcion_id', p.id).eq('sesion', s) : sb.from('asistencias').insert({ inscripcion_id: p.id, sesion: s })).then(() => { setE2(''); recargar(); cambio() }, x => setE2(mensajeError(x))) }
  const conNota = e.nota_minima != null || datos.some(p => p.evaluacion != null), conCert = datos.some(p => p.certificado)
  const calificar = (p: Fila, c: HTMLInputElement) => { const t = c.value.trim().replace(',', '.'), v = t === '' ? null : Number(t); if (v === (p.evaluacion == null ? null : +p.evaluacion)) return; if (v !== null && !(v >= 0 && v <= 10)) { setE2('La nota va de 0 a 10.'); c.value = p.evaluacion ?? ''; return }
    hacer(sb.from('inscripciones').update({ evaluacion: v }).eq('id', p.id)).then(() => { setE2(''); recargar() }, x => { setE2(mensajeError(x)); c.value = p.evaluacion ?? '' }) }
  function bajar() {
    const cab = ['Nombre', ...(ed ? ['DNI', 'Correo', 'Teléfono'] : []), 'Municipio', 'Organismo', ...e.sesiones.map(fecha), 'Encuentros', 'Nota', 'Certificado']
    const t = [cab, ...vis.map(p => [p.nombre, ...(ed ? [p.dni, p.emails?.join(' '), p.telefono] : []), p.municipio, p.entidad, ...e.sesiones.map((_, i) => p.sesiones.includes(i + 1) ? 'Sí' : ''), p.sesiones.length, p.evaluacion, p.certificado])].map(r => r.map(csv).join(';')).join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = `nomina-${e.id}.csv`; a.click(); URL.revokeObjectURL(a.href)
  }
  return <Panel foco={`nomina:${e.id}`} t="Nómina" extra={<div className="acciones"><button className="boton sec" onClick={bajar}><Download size={16} />Descargar nómina</button>{ed && conCert && <BajarCertificado args={{ p_edicion: e.id }} t="Descargar certificados" clase="boton sec" />}{ed && <><button className="boton sec" onClick={() => setAlta(true)}><Plus size={16} />Agregar persona</button><button className="boton sec" onClick={() => setPlanilla(true)}><Upload size={16} />Cargar planilla</button><button className="boton sec" onClick={() => setCertifica(true)}><Award size={16} />Certificar</button></>}</div>}>
    <div className="buscar"><Search size={17} /><input type="search" aria-label="Buscar en la nómina" placeholder={ed ? 'Nombre, DNI, municipio u organismo' : 'Nombre, municipio u organismo'} value={q} onChange={x => { setQ(x.target.value); setN(50) }} /><select aria-label="Filtrar" value={f} onChange={x => { setF(x.target.value); setN(50) }}><option value="todos">Todas las personas</option>{e.sesiones.length > 0 && <><option value="cumplen">Cumplen la asistencia</option><option value="no">No la alcanzan</option></>}<option value="certificadas">Con certificado</option><option value="verificar">Datos a verificar</option></select><span>{num(vis.length)}</span></div>
    {e2 && <Falla>{e2}</Falla>}{aviso && <p className="nota" role="status">{aviso}</p>}
    {vis.length ? <div className="desliza"><table><thead><tr><th>Persona</th>{ed && <th>Contacto</th>}<th>Municipio</th><th>Organismo</th>{e.sesiones.length > 0 && <th>Asistencia</th>}{conNota && <th>Nota</th>}{conCert && <th>Certificado</th>}</tr></thead><tbody>{vis.slice(0, n).map(p => <tr key={p.id}><td><b>{p.nombre}</b>{ed && <small>DNI {p.dni ?? 'sin cargar'}</small>}{p.verificar && <small className="aviso">Verificar datos{p.observaciones ? `: ${p.observaciones}` : ''}</small>}</td>{ed && <td>{p.emails?.join(', ') || <small>Sin correo</small>}<small>{p.telefono}</small></td>}<td>{p.municipio}</td><td>{p.entidad}</td>
      {e.sesiones.length > 0 && <td><div className="marcas">{e.sesiones.map((s, i) => { const si = p.sesiones.includes(i + 1); return ed ? <button key={s} aria-pressed={si} aria-label={`${p.nombre}, ${fecha(s)}`} title={`${fecha(s)}: ${si ? 'presente' : 'ausente'}`} onClick={() => marcar(p, i + 1)} /> : <i key={s} className={si ? 'si' : ''} title={`${fecha(s)}: ${si ? 'presente' : 'ausente'}`} /> })}<span>{p.sesiones.length}/{e.sesiones.length}</span></div></td>}
      {conNota && <td>{ed && !p.certificado ? <input className="nota-n" inputMode="decimal" aria-label={`Nota de ${p.nombre}`} defaultValue={p.evaluacion ?? ''} onBlur={x => calificar(p, x.target)} /> : p.evaluacion ?? ''}</td>}
      {conCert && <td>{p.certificado && <><small>{p.certificado}</small>{ed && <BajarCertificado args={{ p_id: p.id }} />}{ed && <button className="enlace" onClick={() => { if (confirm(`¿Anular el certificado de ${p.nombre}?`)) hacer(sb.rpc('anular_certificado', { p_id: p.id })).then(() => { setE2(''); recargar(); cambio() }, y => setE2(mensajeError(y))) }}>Anular</button>}</>}</td>}</tr>)}</tbody></table></div> : <Vacio titulo="Ninguna persona coincide con la búsqueda" />}
    {vis.length > n && <button className="enlace" onClick={() => setN(n + 100)}>Ver más</button>}
    {certifica && <Modal t="Certificar" cerrar={() => setCertifica(false)}>{e.estado !== 'finalizada' ? <p>Primero marque la edición como finalizada.</p> : <><p>Reciben un número de certificado quienes asistieron al menos a {minimo} de {e.sesiones.length} encuentros{e.nota_minima != null && ` y tienen una nota de ${num(e.nota_minima)} o más`}. No se incluye a quienes tienen datos a verificar o les falta el DNI.</p><p className="nota">{PROGRAMA[e.programa]}.</p>
      <Formulario boton="Emitir certificados" enviar={async d => { await hacer(sb.from('ediciones').update({ horas: d.horas ? +d.horas : null, firmas: d.firmas.trim() }).eq('id', e.id)); const r = await hacer(sb.rpc('certificar', { p_edicion: e.id })); setAviso(`Certificados emitidos: ${num(r.emitidos)}. Personas que no cumplen los requisitos: ${num(r.sin_requisitos)}. Con datos a verificar: ${num(r.a_verificar)}.`); setCertifica(false); recargar(); cambio() }}><DatosCertificado id={e.id} /></Formulario></>}</Modal>}
    {planilla && <Planilla e={e} cerrar={() => setPlanilla(false)} listo={() => { recargar(); cambio() }} />}
    {alta && <Modal t="Agregar persona" cerrar={() => setAlta(false)}><Formulario boton="Agregar" enviar={async d => {
      const dni = d.dni.replace(/\D/g, ''); if (dni.length < 7 || dni.length > 8) throw new Error('El DNI tiene que tener 7 u 8 números.')
      let p = (await hacer(sb.from('personas').select('*').eq('dni', dni)))[0]
      if (!p) p = (await hacer(sb.from('personas').insert({ dni, nombre: d.nombre.trim(), emails: d.email ? [d.email.trim().toLowerCase()] : [], telefono: d.telefono || null, municipio: d.municipio || null, entidad: d.entidad || null }).select()))[0]
      await hacer(sb.from('inscripciones').insert({ edicion_id: e.id, persona_id: p.id, fuente: 'Carga manual' })); setAlta(false); recargar(); cambio()
    }}><Campo t="Apellido y nombre"><input name="nombre" required /></Campo><Campo t="DNI" ayuda="Si ya participó de otra edición, se usan los datos que tiene cargados."><input name="dni" inputMode="numeric" required /></Campo><Campo t="Correo" ayuda="Lo necesita para entrar a su portal."><input name="email" type="email" /></Campo><div className="par"><Campo t="Teléfono"><input name="telefono" /></Campo><Campo t="Municipio"><input name="municipio" /></Campo></div><Campo t="Organismo"><input name="entidad" /></Campo></Formulario></Modal>}</Panel>
}

const COLUMNAS: Record<string, RegExp> = { dni: /^(dni|documento|n.? de documento)/, nombre: /nombre|apellido/, email: /mail|correo/, telefono: /tel|celular/, municipio: /municipio|localidad/, entidad: /organismo|entidad|reparticion|dependencia/, nota: /nota|evaluacion|calificacion/ }
/** Pega una planilla copiada de Excel o de Google Sheets. La primera fila son los títulos. */
function Planilla({ e, cerrar, listo }: { e: Edicion; cerrar: () => void; listo: () => void }) {
  const [t, setT] = useState(''); const [r, setR] = useState<Fila>()
  const filas = t.split(/\r?\n/).filter(x => x.trim()).map(x => x.split(x.includes('\t') ? '\t' : ';').map(c => c.trim())), cab = (filas[0] ?? []).map(c => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())
  const donde = Object.entries(COLUMNAS).map(([k, x]) => [k, cab.findIndex(c => x.test(c))] as const).filter(([, i]) => i >= 0), tiene = (k: string) => donde.some(([x]) => x === k)
  const cuerpo = filas.slice(1).map(f => Object.fromEntries(donde.map(([k, i]) => [k, f[i] ?? ''])))
  return <Modal t="Cargar planilla" cerrar={cerrar} ancho>{r ? <><p>Filas leídas: {num(r.recibidas)}. Inscripciones nuevas: {num(r.inscriptas)}. Notas guardadas: {num(r.notas)}.</p>
      {r.rechazadas.length > 0 && <><h3>Filas sin cargar: {num(r.rechazadas.length)}</h3><ul className="notas">{r.rechazadas.map((x: Fila) => <li key={x.fila}>Fila {x.fila + 1}: {x.motivo}.</li>)}</ul></>}<button className="boton" onClick={cerrar}>Listo</button></>
    : <><p>Copie las celdas desde Excel o Google Sheets, con la fila de títulos, y péguelas acá. Reconoce DNI, nombre, correo, teléfono, municipio, organismo y nota.</p><p className="nota">Si la persona ya existe, se completan solo los datos que le faltan. Para cargar notas alcanza con DNI y nota.</p>
      <Formulario boton={cuerpo.length ? `Cargar ${num(cuerpo.length)} filas` : 'Cargar'} enviar={async () => { if (!tiene('dni')) throw new Error('Falta la columna DNI en la fila de títulos.'); if (!cuerpo.length) throw new Error('No hay filas debajo de los títulos.'); setR(await hacer(sb.rpc('importar_nomina', { p_edicion: e.id, p_filas: cuerpo }))); listo() }}>
        <Campo t="Planilla"><textarea rows={8} value={t} onChange={x => setT(x.target.value)} required /></Campo>{cab.length > 0 && <p className="nota">Columnas reconocidas: {donde.length ? donde.map(([, i]) => filas[0][i]).join(', ') : 'ninguna'}.</p>}</Formulario></>}</Modal>
}
