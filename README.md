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

## Asistente de IA

La función `asistente` consulta un modelo por OpenRouter con los datos que puede ver quien pregunta, sin la nómina. Necesita el secreto `OPENROUTER_API_KEY` en Supabase (Edge Functions, Secrets). `OPENROUTER_MODEL` es opcional. Las preguntas que completa ECOM se cargan con `supabase/privado/datos.sql`, después de `internos.sql`.

## Recorrido y ayuda

En el primer ingreso de cada dispositivo aparece un recorrido guiado según el rol. El botón «?» marca en cada pantalla lo que se puede explicar y permite repetir el recorrido, que también se abre con `#recorrido`. Los textos están en un solo archivo, `supabase/functions/chat/guia.ts`, que usan el recorrido, el botón y el chat. Al agregar una pantalla o un botón, sumarlo ahí y volver a publicar el sitio y la función `chat`.

## Alertas automáticas

Las ven Administración y Equipo ECOM en **Alertas**, con un contador en el menú. Hay dos controles:

- La base (`app.revisar_alertas`) busca vencimientos de los próximos 7 días, pendientes sin fecha, datos de ECOM sin completar, actividades demoradas y rubros excedidos. No usa IA. Una alerta se cierra sola cuando se resuelve la causa.
- La función `alertas` busca contradicciones con IA, sin nómina, mensajes ni usuarios. Si nada cambió desde la última revisión, no la consulta.

Las dos corren todos los días a las 8 (hora argentina). La función se despliega sin verificación de JWT porque la llama la base: exige un número de tarea de un solo uso que solo la base genera. Para programarlas, después de las migraciones:

```sql
create extension if not exists pg_net; create extension if not exists pg_cron;
select cron.schedule('alertas-diarias', '0 11 * * *', $$select app.tarea_diaria('https://<proyecto>.supabase.co/functions/v1/alertas')$$);
```

## Chat de consultas

La función `chat` responde preguntas desde el botón flotante, para ECOM e IALAB. Usa la misma clave de OpenRouter y lee con los permisos de quien pregunta. No recibe la nómina, los mensajes ni los usuarios. Cada respuesta abre la pantalla que corresponde y resalta los elementos: la IA propone el destino (`plan/actividad:1.1`), la función descarta lo que no existe y la interfaz lo busca por `data-foco`. Para que un elemento nuevo se pueda señalar, agregarlo en `PANTALLAS` y en la consigna de `chat/atender.ts`, con el mismo `data-foco` en la pantalla. Si hay un texto sin guardar, el chat ofrece el enlace en lugar de cambiar de pantalla. Admite 100 consultas diarias por persona y no guarda el contenido.
