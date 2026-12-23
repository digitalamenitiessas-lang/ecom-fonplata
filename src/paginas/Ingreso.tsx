import { useState } from 'react'
import { hacer, sb } from '../base'
import { Campo, Formulario } from '../ui'

export default function Ingreso() {
  const [enlace, setEnlace] = useState(false); const [enviado, setEnviado] = useState('')
  return <div className="ingreso">
    <div className="portada"><img src="/logos/ecom-blanco.png" alt="ECOM" />
      <div className="haz" aria-hidden><i /><i /><i /></div>
      <div><h1>Ecosistema IA Chaco</h1><p>Formación, avances e informes sobre el uso de inteligencia artificial en la función pública del Chaco.</p></div></div>
    <div className="puerta">
      {enviado ? <div><h2>Revise su correo</h2><p>Si {enviado} está habilitado, va a recibir un enlace para entrar. Una vez adentro puede crear su contraseña en Mi cuenta.</p><button className="enlace" onClick={() => setEnviado('')}>Volver</button></div> : <>
        <h2>{enlace ? 'Ingresar con un enlace' : 'Ingresar'}</h2>
        <Formulario key={String(enlace)} boton={enlace ? 'Enviar enlace' : 'Ingresar'} enviar={async d => {
          const email = d.email.trim().toLowerCase()
          if (enlace) { await hacer(sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } })); setEnviado(email) }
          else await hacer(sb.auth.signInWithPassword({ email, password: d.clave }))
        }}>
          <Campo t="Correo" ayuda={enlace ? 'El mismo con el que fue invitado o se inscribió al curso.' : undefined}><input name="email" type="email" autoComplete="username" required /></Campo>
          {!enlace && <Campo t="Contraseña"><input name="clave" type="password" autoComplete="current-password" required /></Campo>}
        </Formulario>
        <button className="enlace" onClick={() => setEnlace(!enlace)}>{enlace ? 'Ingresar con contraseña' : 'Es mi primer ingreso u olvidé la contraseña'}</button></>}
      <div className="socios"><img src="/logos/fonplata.png" alt="FONPLATA, Banco de Desarrollo" /><img src="/logos/ialab.svg" alt="UBA IALAB" /></div>
    </div></div>
}
