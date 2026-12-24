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

`supabase/privado` contiene datos personales y documentación interna. Está excluido del repositorio y se carga aparte, después de las migraciones, en este orden: `proyecto.sql`, `internos.sql`, `personas.sql`, `evidencias.sql`, `acceso.sql`. La demo y los controles también los necesitan.

## Asistente de IA

La función `asistente` consulta un modelo por OpenRouter con los datos que puede ver quien pregunta, sin la nómina. Necesita el secreto `OPENROUTER_API_KEY` en Supabase (Edge Functions, Secrets). `OPENROUTER_MODEL` es opcional. Las preguntas que completa ECOM se cargan con `supabase/privado/datos.sql`, después de `internos.sql`.

## Evidencias y cálculo de avances

Ningún avance cuenta sin un respaldo aprobado por una persona distinta de quien lo cargó. Lo exige la base, no la interfaz.

- **Metas y presupuesto ejecutado** no se escriben: los calcula `app.recalcular`. `metas.fuente` indica de dónde sale cada valor (certificados, referentes, municipios, productos, pilotos o respaldos).
- **Productos**: no pasan a «Aprobado» sin un respaldo aprobado. Si se le quita la aprobación, vuelven a revisión.
- **Desembolsos**: un tramo no pasa a «Solicitado» si le faltan requisitos.
- **Certificados**: `certificar` los emite a quienes cumplen asistencia y nota. Solo suman las ediciones marcadas como parte de la cooperación.
- **Municipios**: se comparan con el catálogo `municipios`, para que un mismo municipio escrito de dos formas no cuente dos veces.
- **Pilotos**: la mejora exige muestra completa, 15% menos de tiempo neto y no perder calidad ni trazabilidad. Una experiencia evaluada queda cerrada.
- **Decisiones**: una vez tomadas, con su acta, no se modifican.

Los respaldos y las actas se cargan como archivo (PDF, JPG, PNG, WebP, Word o Excel, hasta 20 MB) o como enlace `https://` (`20261224100000_archivos.sql`, `src/Archivo.tsx`).

- Los archivos están en el depósito privado `respaldos` de Supabase Storage. Cada uno se lee con los permisos de su respaldo o decisión, mediante una dirección que vence a los 5 minutos.
- **Escanear** (`src/Escaner.tsx`, `src/digitalizar.ts`): recorta la hoja, quita sombras, lee el texto en español y arma un PDF en el que se puede buscar. Todo ocurre en el navegador, con Tesseract: el documento no pasa por ningún servicio de IA. `vite.config.ts` copia el lector a `assets/ocr`. El servidor web tiene que permitir `'wasm-unsafe-eval'` en `script-src`.
- Un archivo subido no se reemplaza. Uno en uso no se borra.
- La copia de la base no incluye los archivos: hay que copiar el depósito aparte.

## Redacción de informes con IA

La función `redactor` escribe los informes. Usa `OPENROUTER_API_KEY` y, si se define, `OPENROUTER_MODEL_INFORMES` (por defecto, `anthropic/claude-opus-5.6`).

1. **Datos** (`hechos.ts`): reúne lo que puede ver el destinatario del informe, con las cuentas ya hechas. En un informe para FONPLATA no entra nada interno, aunque lo escriba ECOM. Nunca entra la nómina.
2. **Redacción y revisión** (`atender.ts`): una consulta escribe y otra corrige. Cada párrafo declara sus fuentes.
3. **Control** (`texto.ts`), sin IA: compara cada cifra con los datos vigentes. En los párrafos de la IA exige que esté en la fuente citada; en los corregidos a mano, que exista en los datos. No juzga el sentido de la frase: el informe lo tiene que leer una persona.

Los textos propuestos (`informe_redacciones`) y las versiones (`informe_versiones`) los ve solo quien trabaja en el informe. Límite: 40 textos por persona cada 24 horas.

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

## Tablero

El Tablero cambia según la etapa del proyecto y la institución (`20261224090000_tablero.sql`, `src/avance.ts`).

- **En formulación** muestra el camino a la aprobación. **En ejecución**, el mes en curso, las metas y los atrasos.
- **Ritmo:** compara cada meta con un avance parejo dentro de los meses que le asigna el plan de trabajo. Necesita la fecha de inicio, que ECOM carga en el Tablero.
- **Cobertura:** muestra los 70 municipios, solo con cantidades.
- **Resumen para imprimir:** la versión para FONPLATA incluye solo lo marcado como visible para el Banco.

## Conversaciones y acciones

En Mensajes se escribe a personas elegidas o a instituciones completas (`20261224080000_cadenas.sql`).

- **Entre personas:** la leen solo sus participantes. Tampoco la ve la administración si no participa. Quien se suma lee toda la cadena, y queda escrito quién lo sumó. La cierra quien la inició.
- **Acciones:** dentro de una conversación se le pide algo a un participante, con plazo opcional. La marca como hecha quien la tiene a cargo o quien la pidió. Los inscriptos no ven ni reciben acciones.
- **Recordatorios:** la tarea diaria avisa el día anterior al plazo, el mismo día y una vez al vencer.

## Aplicación instalable y avisos push

La plataforma se instala como aplicación en Android, iPhone y computadoras (`public/manifest.webmanifest`, `public/sw.js`). Sin conexión abre igual, pero no muestra datos: nunca se guardan datos del proyecto en el dispositivo.

Cada persona activa los avisos en Mi cuenta, en cada dispositivo. En iPhone y iPad hace falta instalar antes la aplicación.

- **A quién se avisa** lo decide la base (`20261224070000_avisos.sql`) con las mismas reglas de lectura de cada rol. Avisa por mensajes, informes, novedades, respaldos y alertas importantes.
- **Qué muestra:** quién escribió o el título del informe, la novedad o el respaldo. No incluye el texto de los mensajes ni el nombre de los inscriptos.
- **Envío:** la función `avisos` cifra cada aviso para el navegador de destino. Se publica con `--no-verify-jwt`; la protege un número de lote de un solo uso.
- **Bajas:** al salir, suspender un usuario o restablecer su contraseña, sus dispositivos dejan de recibir avisos.

Al publicar, después de la migración y la función, hay que indicarle a la base la dirección de la función. Sin ese dato no se envía nada:

```sql
update app.avisos_servidor set url = 'https://<proyecto>.supabase.co/functions/v1/avisos';
```

Las claves se generan solas la primera vez y la privada queda en la base. Si se reemplazan, cada dispositivo se vuelve a registrar cuando su dueño abre la aplicación.

## Chat de consultas

La función `chat` responde preguntas desde el botón flotante, para ECOM e IALAB. Usa la misma clave de OpenRouter y lee con los permisos de quien pregunta. No recibe la nómina, los mensajes ni los usuarios. Cada respuesta abre la pantalla que corresponde y resalta los elementos: la IA propone el destino (`plan/actividad:1.1`), la función descarta lo que no existe y la interfaz lo busca por `data-foco`. Para que un elemento nuevo se pueda señalar, agregarlo en `PANTALLAS` y en la consigna de `chat/atender.ts`, con el mismo `data-foco` en la pantalla. Si hay un texto sin guardar, el chat ofrece el enlace en lugar de cambiar de pantalla. Admite 100 consultas diarias por persona y no guarda el contenido.
