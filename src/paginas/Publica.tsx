import { useEffect, useState, type ReactNode } from 'react'
import { CircleCheck, CircleX } from 'lucide-react'
import { fecha, hacer, mensajeError, sb, type Fila } from '../base'
import { Campo, Cargando, Falla, Formulario } from '../ui'

/** Páginas que se abren desde un QR, sin iniciar sesión. */
const Marco = ({ children }: { children: ReactNode }) => <div className="publica"><header><img src="/logos/ecom-blanco.png" alt="ECOM" /><span>Ecosistema IA Chaco</span></header><main>{children}</main></div>
export const esPublica = (h: string) => /^(asistir|verificar)(\/|$)/.test(h)
export default function Publica({ hash, conSesion }: { hash: string; conSesion: boolean }) {
  const [que, codigo = ''] = hash.split('/')
  return <Marco>{que === 'asistir' ? <Asistir key={codigo} codigo={codigo} conSesion={conSesion} /> : <Verificar key={codigo} codigo={codigo} />}</Marco>
}

const MOTIVO: Record<string, string> = {
  cerrado: 'El registro de asistencia está cerrado. Avise a quien da el encuentro.', vencido: 'El código venció. Vuelva a escanear el que está en la pantalla.',
  limite: 'Hubo demasiados intentos. Avise a quien da el encuentro para que registre su asistencia.', no_inscripto: 'No encontramos ese DNI entre los inscriptos. Revise el número o avise a quien da el encuentro.',
}
function equipo() { try { const k = 'equipo-qr', v = localStorage.getItem(k) || crypto.randomUUID(); localStorage.setItem(k, v); return v } catch { return null } }
function Asistir({ codigo, conSesion }: { codigo: string; conSesion: boolean }) {
  const [r, setR] = useState<Fila>(), [propio, setPropio] = useState(conSesion)
  const enviar = async (dni: string | null) => { const x = await hacer(sb.rpc('asistir', { p_codigo: codigo, p_dni: dni, p_equipo: equipo() })); if (!x.ok) throw new Error(MOTIVO[x.motivo] ?? 'No se pudo registrar.'); setR({ ...x, fin: dni?.replace(/\D/g, '').slice(-3) }) }
  if (r) return <div role="status"><CircleCheck size={56} className="si" aria-hidden /><h1>{r.ya ? 'Su asistencia ya estaba registrada' : 'Asistencia registrada'}</h1><p>{r.curso}, {r.sede}</p><p>Encuentro del {fecha(r.fecha)}{r.fin && `. DNI terminado en ${r.fin}`}.</p><p className="nota">Ya puede cerrar esta página.</p></div>
  return <><h1>Registrar asistencia</h1>{propio ? <><Formulario boton="Registrar mi asistencia" espera="Registrando" enviar={() => enviar(null)}>{null}</Formulario><button className="enlace" onClick={() => setPropio(false)}>Registrar con un DNI</button></>
    : <Formulario boton="Registrar" espera="Registrando" enviar={d => { const n = d.dni.replace(/\D/g, ''); if (n.length < 7 || n.length > 8) throw new Error('El DNI tiene que tener 7 u 8 números.'); return enviar(n) }}><Campo t="Su DNI" ayuda="Con o sin puntos."><input name="dni" inputMode="numeric" autoComplete="off" autoFocus required /></Campo></Formulario>}</>
}
function Verificar({ codigo }: { codigo: string }) {
  const [r, setR] = useState<Fila>(), [falla, setFalla] = useState('')
  useEffect(() => { if (codigo) hacer(sb.rpc('verificar_certificado', { p_codigo: codigo })).then(setR, e => setFalla(mensajeError(e))) }, [codigo])
  if (falla) return <><h1>Verificar un certificado</h1><Falla>{falla}</Falla></>
  if (!codigo) return <><h1>Verificar un certificado</h1><Formulario boton="Verificar" enviar={async d => { location.hash = 'verificar/' + d.codigo.replace(/[^0-9a-f]/gi, '').toUpperCase() }}><Campo t="Código de verificación" ayuda="Está debajo del QR del certificado."><input name="codigo" autoCapitalize="characters" autoComplete="off" required /></Campo></Formulario></>
  if (!r) return <Cargando />
  return r.valido ? <div><CircleCheck size={56} className="si" aria-hidden /><h1>El certificado es válido</h1><dl><dt>Otorgado a</dt><dd>{r.nombre}{r.dni && <small>DNI terminado en {r.dni}</small>}</dd><dt>Curso</dt><dd>{r.curso}, {r.sede}{r.horas && <small>{r.horas} horas</small>}</dd><dt>Emitido</dt><dd>{fecha(r.fecha)}</dd><dt>Número</dt><dd>{r.numero}</dd></dl></div>
    : <div><CircleX size={56} className="no" aria-hidden /><h1>No es un certificado válido</h1><p>El código no corresponde a un certificado vigente. Puede estar mal escrito o el certificado puede haber sido anulado.</p><a href="#verificar">Escribir otro código</a></div>
}
