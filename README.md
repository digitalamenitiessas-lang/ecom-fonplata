# Ecosistema IA Chaco

Plataforma de ECOM para seguir el proyecto, la formación, los informes y la comunicación entre ECOM, UBA IALAB, FONPLATA y los inscriptos.

## Roles

| Rol | Qué puede hacer |
|---|---|
| Administración ECOM | Todo, más usuarios y registro de cambios |
| Equipo ECOM | Edita el proyecto, ve los datos de inscriptos y presenta informes |
| UBA IALAB | Lee el proyecto, ve la nómina sin DNI ni contacto y prepara informes para ECOM |
| FONPLATA | Ve avance, presupuesto, resúmenes sin datos personales e informes presentados |
| Inscripto | Ve su asistencia y novedades, y hace consultas |

## Usuarios

Los crea la administración desde **Usuarios**: con correo, nombre corto o DNI y una contraseña provisoria que hay que cambiar en el primer ingreso. Desde ahí también se restablecen contraseñas y se suspenden accesos. No hace falta servidor de correo. Las altas pasan por la función `supabase/functions/usuarios`, que controla que quien pide sea administrador.

El primer administrador se crea en Supabase (Authentication > Users > Add user, con Auto Confirm) con el correo cargado en `invitaciones`.

Los permisos se aplican en la base de datos (`supabase/migrations`), no en la interfaz.

## Uso local

```bash
npm install
npm run demo   # Postgres local con las migraciones, requiere PostgreSQL instalado
VITE_SUPABASE_URL=http://127.0.0.1:54320 VITE_SUPABASE_PUBLISHABLE_KEY=demo npm run dev
npm test       # controla los permisos de cada rol
```

Con Supabase: copiar `.env.example` a `.env.local` y completar la URL y la clave publicable. Nunca usar la clave secreta en este proyecto.

## Datos privados

`supabase/privado` contiene datos personales y documentación interna. Está excluido del repositorio y se carga aparte, después de las migraciones, en este orden: `proyecto.sql`, `internos.sql`, `personas.sql`, `acceso.sql`. La demo y los controles también los necesitan.
