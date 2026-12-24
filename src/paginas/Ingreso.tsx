import { useRef } from 'react'
import { aCorreo, hacer, sb } from '../base'
import { recien } from '../Bienvenida'
import { Campo, Clave, Formulario } from '../ui'

export default function Ingreso() {
  const caja = useRef<HTMLDivElement>(null)
  async function entrar(d: Record<string, string>) {
    recien(true)
    try { await hacer(sb.auth.signInWithPassword({ email: aCorreo(d.usuario), password: d.clave })) }
    catch (e) { recien(false); caja.current?.querySelector<HTMLInputElement>('[name=clave]')?.select(); throw e }
  }
  return <div className="ingreso" role="main">
    <div className="portada"><img src="/logos/ecom-blanco.png" alt="ECOM" />
      <ul className="haz"><li>Plan de trabajo y avances</li><li>Formación en IA</li><li>Informes y mensajes</li></ul>
      <div><h1>Ecosistema IA Chaco</h1><p>Inteligencia artificial en la función pública del Chaco.</p></div></div>
    <div className="puerta" ref={caja}>
      <div><h2>Ingrese a su cuenta</h2><p>Con el usuario que le dio ECOM.</p></div>
      <Formulario boton="Ingresar" espera="Ingresando" enviar={entrar}>
        <Campo t="Usuario, correo o DNI"><input name="usuario" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus={matchMedia('(pointer:fine)').matches} required /></Campo>
        <Clave t="Contraseña" name="clave" autoComplete="current-password" required />
      </Formulario>
      <details><summary>No puedo ingresar</summary><ul>
        <li><b>Es su primer ingreso.</b> Use la contraseña provisoria que recibió. Después va a elegir una propia.</li>
        <li><b>Olvidó la contraseña.</b> Pida una nueva a la administración de ECOM.</li>
        <li><b>Usa su DNI.</b> Puede escribirlo con o sin puntos.</li></ul></details>
      <a href="#verificar">Verificar un certificado</a>
      <div className="socios"><img src="/logos/fonplata.png" alt="FONPLATA, Banco de Desarrollo" /><img src="/logos/ialab.svg" alt="UBA IALAB" /></div>
    </div></div>
}
