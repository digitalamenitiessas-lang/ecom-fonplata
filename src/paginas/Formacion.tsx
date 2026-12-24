import { useEffect, useState } from 'react'
import { Download, Plus, Search } from 'lucide-react'
import { conDato, fecha, gestiona, hacer, mensajeError, num, rpc, sb, useDatos, type Edicion, type Fila, type Perfil } from '../base'
import { BarrasH, Campo, Cargando, Columnas, Estado, Falla, Formulario, Modal, Panel, Titulo, Vacio } from '../ui'
import { useFoco } from '../foco'

const csv = (v: any) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replaceAll('"', '""')}"` }

export default function Formacion({ yo }: { yo: Perfil }) {
  const { datos: eds, error, recargar } = useDatos(() => rpc('resumen_ediciones') as Promise<Edicion[]>); const [id, setId] = useState(''); const [nueva, setNueva] = useState(false); const [e2, setE2] = useState('')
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
          {yo.rol !== 'fonplata' && <div><dt>Registros a verificar</dt><dd>{num(e.verificar)}</dd></div>}</dl>
        {e.nota && <p className="nota">{e.nota}</p>}
        {ed && <div className="controles"><Campo t="Asistencia mínima"><select value={e.umbral} onChange={x => guardar({ umbral: +x.target.value })}>{[0.6, 0.7, 0.75, 0.8, 0.9, 1].map(u => <option key={u} value={u}>{u * 100}%</option>)}</select></Campo>
          <Campo t="Estado"><select value={e.estado} onChange={x => guardar({ estado: x.target.value })}><option value="convocatoria">En convocatoria</option><option value="en_curso">En curso</option><option value="finalizada">Finalizada</option></select></Campo>
          <Formulario limpiar boton="Agregar fecha" className="linea" enviar={async d => { if (e.sesiones.includes(d.f)) throw new Error('Esa fecha ya está cargada.'); if (e.sesiones.length && d.f < e.sesiones.at(-1)!) throw new Error('Cargue las fechas en orden: tiene que ser posterior al último encuentro.'); await hacer(sb.from('ediciones').update({ sesiones: [...e.sesiones, d.f] }).eq('id', e.id)); recargar() }}><Campo t="Nuevo encuentro"><input name="f" type="date" required /></Campo></Formulario></div>}
        {e2 && <Falla>{e2}</Falla>}</Panel>
      {e.sesiones.length > 0 && <div className="dos"><Panel foco={`asistencia:${e.id}`} t="Asistentes por encuentro"><Columnas datos={e.sesiones.map((s, i) => ({ n: fecha(s).replace(/ (de )?\d{4}$/, ''), det: `Encuentro del ${fecha(s)}`, c: e.por_sesion[i + 1] ?? 0 }))} /></Panel>
        <Panel foco={`cantidad:${e.id}`} t="Personas según encuentros asistidos"><Columnas resaltar={i => i >= minimo} datos={Array.from({ length: e.sesiones.length + 1 }, (_, i) => ({ n: String(i), det: `Asistieron a ${i} encuentros`, c: e.por_cantidad[i] ?? 0 }))} /><p className="nota">En color pleno, quienes alcanzan el mínimo de {minimo} encuentros.</p></Panel></div>}
      <div className="dos">{([['Municipio de origen', e.municipios, 'municipios'], ['Organismo', e.entidades, 'organismos']] as const).map(([t, l, k]) => { const con = conDato(l, e.personas), sin = l.find(x => x.n === 'Sin dato')?.c ?? 0; return <Panel key={t} foco={`${k}:${e.id}`} t={t} extra={<small>{con.length ? `${con.length} en total` : ''}</small>}>{con.length ? <BarrasH datos={con} /> : <Vacio titulo="Dato no registrado">Falta en {num(sin)} de {num(e.personas)} personas.</Vacio>}{sin > 0 && con.length > 0 && <p className="nota">{sin} personas sin este dato.</p>}</Panel> })}</div>
      {yo.rol !== 'fonplata' && <Nomina key={e.id} e={e} ed={ed} cambio={recargar} />}</>}
    {nueva && <Modal t="Nueva edición" cerrar={() => setNueva(false)}><Formulario boton="Crear edición" enviar={async d => { const nid = `${d.anio}-${d.sede.normalize('NFD').replace(/[^\w ]/g, '').trim().toLowerCase().replace(/\s+/g, '-')}`; await hacer(sb.from('ediciones').insert({ id: nid, nombre: d.nombre, sede: d.sede })); setNueva(false); setId(nid); recargar() }}>
      <Campo t="Nombre del curso"><input name="nombre" required /></Campo><Campo t="Sede"><input name="sede" required /></Campo><Campo t="Año"><input name="anio" type="number" min={2026} max={2040} defaultValue={new Date().getFullYear()} required /></Campo></Formulario></Modal>}</>
}

function Nomina({ e, ed, cambio }: { e: Edicion; ed: boolean; cambio: () => void }) {
  const { datos, error, recargar } = useDatos(() => rpc('nomina', { p_edicion: e.id }) as Promise<Fila[]>, [e.id]); const [q, setQ] = useState(''); const [f, setF] = useState('todos'); const [n, setN] = useState(50); const [alta, setAlta] = useState(false); const [e2, setE2] = useState('')
  if (error) return <Falla>{error}</Falla>
  if (!datos) return <Cargando />
  const minimo = Math.ceil(e.umbral * e.sesiones.length - 1e-9), limpio = (s: any) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const vis = datos.filter(p => (f === 'todos' || (f === 'verificar' ? p.verificar : f === 'cumplen' ? p.sesiones.length >= minimo : p.sesiones.length < minimo)) && limpio([p.nombre, p.dni, p.municipio, p.entidad].join(' ')).includes(limpio(q)))
  const marcar = (p: Fila, s: number) => { const si = p.sesiones.includes(s); hacer(si ? sb.from('asistencias').delete().eq('inscripcion_id', p.id).eq('sesion', s) : sb.from('asistencias').insert({ inscripcion_id: p.id, sesion: s })).then(() => { setE2(''); recargar(); cambio() }, x => setE2(mensajeError(x))) }
  function bajar() {
    const cab = ['Nombre', ...(ed ? ['DNI', 'Correo', 'Teléfono'] : []), 'Municipio', 'Organismo', ...e.sesiones.map(fecha), 'Encuentros']
    const t = [cab, ...vis.map(p => [p.nombre, ...(ed ? [p.dni, p.emails?.join(' '), p.telefono] : []), p.municipio, p.entidad, ...e.sesiones.map((_, i) => p.sesiones.includes(i + 1) ? 'Sí' : ''), p.sesiones.length])].map(r => r.map(csv).join(';')).join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = `nomina-${e.id}.csv`; a.click(); URL.revokeObjectURL(a.href)
  }
  return <Panel foco={`nomina:${e.id}`} t="Nómina" extra={<div className="acciones"><button className="boton sec" onClick={bajar}><Download size={16} />Descargar</button>{ed && <button className="boton sec" onClick={() => setAlta(true)}><Plus size={16} />Agregar persona</button>}</div>}>
    <div className="buscar"><Search size={17} /><input type="search" aria-label="Buscar en la nómina" placeholder={ed ? 'Nombre, DNI, municipio u organismo' : 'Nombre, municipio u organismo'} value={q} onChange={x => { setQ(x.target.value); setN(50) }} /><select aria-label="Filtrar" value={f} onChange={x => { setF(x.target.value); setN(50) }}><option value="todos">Todas las personas</option>{e.sesiones.length > 0 && <><option value="cumplen">Cumplen la asistencia</option><option value="no">No la alcanzan</option></>}<option value="verificar">Datos a verificar</option></select><span>{num(vis.length)}</span></div>
    {e2 && <Falla>{e2}</Falla>}
    {vis.length ? <div className="desliza"><table><thead><tr><th>Persona</th>{ed && <th>Contacto</th>}<th>Municipio</th><th>Organismo</th>{e.sesiones.length > 0 && <th>Asistencia</th>}</tr></thead><tbody>{vis.slice(0, n).map(p => <tr key={p.id}><td><b>{p.nombre}</b>{ed && <small>DNI {p.dni ?? 'sin cargar'}</small>}{p.verificar && <small className="aviso">Verificar datos{p.observaciones ? `: ${p.observaciones}` : ''}</small>}</td>{ed && <td>{p.emails?.join(', ') || <small>Sin correo</small>}<small>{p.telefono}</small></td>}<td>{p.municipio}</td><td>{p.entidad}</td>
      {e.sesiones.length > 0 && <td><div className="marcas">{e.sesiones.map((s, i) => { const si = p.sesiones.includes(i + 1); return ed ? <button key={s} aria-pressed={si} aria-label={`${p.nombre}, ${fecha(s)}`} title={`${fecha(s)}: ${si ? 'presente' : 'ausente'}`} onClick={() => marcar(p, i + 1)} /> : <i key={s} className={si ? 'si' : ''} title={`${fecha(s)}: ${si ? 'presente' : 'ausente'}`} /> })}<span>{p.sesiones.length}/{e.sesiones.length}</span></div></td>}</tr>)}</tbody></table></div> : <Vacio titulo="Ninguna persona coincide con la búsqueda" />}
    {vis.length > n && <button className="enlace" onClick={() => setN(n + 100)}>Ver más</button>}
    {alta && <Modal t="Agregar persona" cerrar={() => setAlta(false)}><Formulario boton="Agregar" enviar={async d => {
      const dni = d.dni.replace(/\D/g, ''); if (dni.length < 7 || dni.length > 8) throw new Error('El DNI tiene que tener 7 u 8 números.')
      let p = (await hacer(sb.from('personas').select('*').eq('dni', dni)))[0]
      if (!p) p = (await hacer(sb.from('personas').insert({ dni, nombre: d.nombre.trim(), emails: d.email ? [d.email.trim().toLowerCase()] : [], telefono: d.telefono || null, municipio: d.municipio || null, entidad: d.entidad || null }).select()))[0]
      await hacer(sb.from('inscripciones').insert({ edicion_id: e.id, persona_id: p.id, fuente: 'Carga manual' })); setAlta(false); recargar(); cambio()
    }}><Campo t="Apellido y nombre"><input name="nombre" required /></Campo><Campo t="DNI" ayuda="Si ya participó de otra edición, se usan los datos que tiene cargados."><input name="dni" inputMode="numeric" required /></Campo><Campo t="Correo" ayuda="Lo necesita para entrar a su portal."><input name="email" type="email" /></Campo><div className="par"><Campo t="Teléfono"><input name="telefono" /></Campo><Campo t="Municipio"><input name="municipio" /></Campo></div><Campo t="Organismo"><input name="entidad" /></Campo></Formulario></Modal>}</Panel>
}
