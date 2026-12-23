import { aCorreo, hacer, sb } from '../base'
import { Campo, Formulario } from '../ui'

export default function Ingreso() {
  return <div className="ingreso">
    <div className="portada"><img src="/logos/ecom-blanco.png" alt="ECOM" />
      <div className="haz" aria-hidden><i /><i /><i /></div>
      <div><h1>Ecosistema IA Chaco</h1><p>Formación, avances e informes sobre el uso de inteligencia artificial en la función pública del Chaco.</p></div></div>
    <div className="puerta">
      <h2>Ingresar</h2>
      <Formulario boton="Ingresar" enviar={d => hacer(sb.auth.signInWithPassword({ email: aCorreo(d.usuario), password: d.clave }))}>
        <Campo t="Usuario" ayuda="Su usuario, correo o DNI."><input name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} required /></Campo>
        <Campo t="Contraseña"><input name="clave" type="password" autoComplete="current-password" required /></Campo>
      </Formulario>
      <p className="nota">Si olvidó la contraseña, pida una nueva a la administración de ECOM.</p>
      <div className="socios"><img src="/logos/fonplata.png" alt="FONPLATA, Banco de Desarrollo" /><img src="/logos/ialab.svg" alt="UBA IALAB" /></div>
    </div></div>
}
