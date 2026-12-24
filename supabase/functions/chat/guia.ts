// Guía única de la plataforma. La usan el recorrido, el botón de ayuda (src/Guia.tsx) y el chat (atender.ts).
// Para explicar algo nuevo alcanza con agregarlo acá. `en` es un selector dentro de la pantalla; sin `en`, lo sabe solo el chat.
export type RolGuia = 'admin' | 'ecom' | 'ialab' | 'fonplata' | 'inscripto'
export type Pieza = { id: string; seccion: string; t: string; texto: string; edita?: string; roles?: RolGuia[]; en?: string }
const E: RolGuia[] = ['admin', 'ecom'], EI: RolGuia[] = [...E, 'ialab'], T: RolGuia[] = [...EI, 'fonplata']

export const SECCIONES: Record<string, { t: string; texto: string; roles: RolGuia[] }> = {
  tablero: { t: 'Tablero', texto: 'Resume el proyecto según la etapa: qué tiene que hacer cada uno, camino a la aprobación, metas y su ritmo, cobertura territorial y resumen para imprimir.', roles: T },
  alertas: { t: 'Alertas', texto: 'Avisa sobre vencimientos, datos faltantes y contradicciones. Se revisa todos los días a las 8.', roles: E },
  asuntos: { t: 'Observaciones', texto: 'Reúne las observaciones de FONPLATA, las consultas y las definiciones pendientes, con su estado y respuesta.', roles: T },
  datos: { t: 'Datos de ECOM', texto: 'Lista la información que ECOM tiene que completar para responder a FONPLATA.', roles: EI },
  asistente: { t: 'Asistente', texto: 'Una IA revisa todo el proyecto y señala contradicciones y datos faltantes.', roles: EI },
  plan: { t: 'Plan de trabajo', texto: 'Muestra el cronograma, los productos, las metas y los riesgos de cada componente.', roles: T },
  presupuesto: { t: 'Presupuesto', texto: 'Muestra lo previsto y lo ejecutado por rubro, y los desembolsos.', roles: T },
  evidencias: { t: 'Evidencias', texto: 'Reúne los documentos que respaldan productos, metas, gastos y requisitos. Un avance cuenta recién cuando se aprueba su respaldo.', roles: T },
  pilotos: { t: 'Pilotos', texto: 'Compara el tiempo, la calidad y la trazabilidad con y sin asistencia de IA.', roles: T },
  decisiones: { t: 'Decisiones', texto: 'Registro del comité de dirección, con sus actas, responsables y plazos.', roles: T },
  formacion: { t: 'Formación', texto: 'Muestra los cursos, la cantidad de participantes, la asistencia y su origen.', roles: T },
  informes: { t: 'Informes', texto: 'Acá se preparan, se presentan y se leen los informes. Se pueden imprimir o guardar en PDF.', roles: T },
  mensajes: { t: 'Mensajes', texto: 'Conversaciones entre personas o instituciones, con acciones asignadas y sus plazos, y consultas de los inscriptos.', roles: [...T, 'inscripto'] },
  novedades: { t: 'Novedades', texto: 'Avisos que el equipo organizador publica para los inscriptos.', roles: [...EI, 'inscripto'] },
  usuarios: { t: 'Usuarios', texto: 'Acá se crean los accesos, se restablecen contraseñas y se suspenden usuarios.', roles: ['admin'] },
  registro: { t: 'Registro', texto: 'Muestra quién cambió qué y cuándo. Incluye los últimos 300 cambios.', roles: ['admin'] },
  curso: { t: 'Mi curso', texto: 'Muestra las fechas de los encuentros y su asistencia.', roles: ['inscripto'] },
  cuenta: { t: 'Mi cuenta', texto: 'Acá cambia su contraseña, instala la aplicación y activa los avisos en el celular o la computadora.', roles: [...T, 'inscripto'] },
}

/** `seccion: '*'` está en todas las pantallas y su selector se busca en toda la página. */
export const PIEZAS: Pieza[] = [
  { id: 'menu', seccion: '*', t: 'Menú', texto: 'Desde acá se llega a todas las secciones. Solo aparecen las que corresponden a su rol.', en: 'aside nav, aside .menu' },
  { id: 'cuenta', seccion: '*', t: 'Su cuenta', texto: 'Muestra su nombre y su rol. Al tocarlo puede cambiar la contraseña y activar los avisos.', en: 'aside .pie a' },
  { id: 'salir', seccion: '*', t: 'Cerrar sesión', texto: 'Sale de la plataforma en este dispositivo. Úselo siempre en computadoras compartidas.', en: 'aside .pie button' },
  { id: 'saludo', seccion: '*', t: 'Saludo', texto: 'Al ingresar, cuenta lo que cambió desde su última visita en este dispositivo. Cada etiqueta lleva a la sección.', en: '#contenido .saludo' },
  { id: 'chat', seccion: '*', t: 'Chat de consultas', texto: 'Pregunte con sus palabras sobre el proyecto o sobre cómo usar la plataforma. La respuesta abre la pantalla que corresponde y resalta el dato. Admite 100 consultas por día.', roles: EI, en: '.chat-boton' },
  { id: 'ayuda', seccion: '*', t: 'Botón de ayuda', texto: 'Tóquelo en cualquier pantalla y elija lo que quiera entender. También permite repetir este recorrido.', en: '.ayuda-boton' },

  { id: 'tablero-estado', seccion: 'tablero', t: 'Estado general', texto: 'Muestra la etapa de la operación y las cifras que importan en ese momento: antes de la aprobación, las respuestas al Banco; después, la ejecución.', edita: 'La etapa se cambia con el selector. Una vez aprobada la operación, ahí mismo se carga la fecha de inicio.', en: '.hero' },
  { id: 'tablero-hoy', seccion: 'tablero', t: 'Qué tengo que hacer', texto: 'Reúne las acciones que le pidieron, los vencimientos de los próximos 14 días, los mensajes sin leer y lo que espera su revisión. Lo vencido aparece primero.', en: '[data-foco=hoy]' },
  { id: 'tablero-resumen', seccion: 'tablero', t: 'Resumen para imprimir', texto: 'Arma una hoja con el estado del proyecto. La versión para FONPLATA incluye solo lo que el Banco puede ver.', en: '.hero-t .boton' },
  { id: 'tablero-metas', seccion: 'tablero', t: 'Metas comprometidas', texto: 'Compara lo alcanzado con lo comprometido. Durante la ejecución indica si cada meta va en ritmo o atrasada según el plan de trabajo.', edita: 'No se escriben a mano: salen de los certificados, los pilotos, los productos y los respaldos aprobados.', en: '[data-foco=metas]' },
  { id: 'tablero-proximo', seccion: 'tablero', t: 'Próximo desembolso', texto: 'Muestra cuántos requisitos del próximo tramo están cumplidos.', en: '[data-foco=proximo]' },
  { id: 'tablero-aprobacion', seccion: 'tablero', t: 'Camino a la aprobación', texto: 'Durante la formulación, muestra cómo está la respuesta a cada observación del Banco. ECOM e IALAB ven también las definiciones abiertas y los datos que faltan.', en: '[data-foco=aprobacion]' },
  { id: 'tablero-cobertura', seccion: 'tablero', t: 'Cobertura territorial', texto: 'Muestra los 70 municipios y distingue los que tienen agentes formados, los que solo participaron en cursos anteriores y los que no tienen participantes.', en: '[data-foco=cobertura]' },
  { id: 'tablero-movimientos', seccion: 'tablero', t: 'Últimos movimientos', texto: 'Los cinco informes o conversaciones con actividad más reciente. Toque uno para abrirlo.', en: '[data-foco=movimientos]' },
  { id: 'tablero-formacion', seccion: 'tablero', t: 'Formación', texto: 'Resume cada curso e indica si es un antecedente o suma a las metas de la cooperación.', en: '[data-foco=formacion]' },

  { id: 'alertas-lista', seccion: 'alertas', t: 'Alertas abiertas', texto: 'Cada una explica qué pasa y lleva al lugar donde se resuelve. Se cierra sola cuando se corrige la causa. Con «Descartar» deja de aparecer. Las que señala la IA hay que verificarlas.', en: '.titulo ~ .panel' },
  { id: 'alertas-actualizar', seccion: 'alertas', t: 'Actualizar', texto: 'Vuelve a revisar vencimientos y datos faltantes en el momento. La búsqueda de contradicciones con IA se hace una vez por día.', en: '.titulo .acciones .boton' },

  { id: 'asuntos-lista', seccion: 'asuntos', t: 'Lista de temas', texto: 'Toque un tema para leer el detalle y la respuesta.', edita: 'Ahí también se escribe la respuesta, se asigna un responsable y un vencimiento, y se marca si FONPLATA puede verlo.', en: '.lista.grande' },
  { id: 'asuntos-estado', seccion: 'asuntos', t: 'Estado del tema', texto: 'Va de pendiente a en preparación, respondido y cerrado.', edita: 'Se cambia desde acá y queda guardado en el momento.', en: '.lista.grande .estado' },
  { id: 'asuntos-interno', seccion: 'asuntos', t: 'Tema interno', texto: 'El ojo tachado indica que FONPLATA no ve ese tema.', edita: 'Para mostrarlo, ábralo y marque «Visible para FONPLATA».', roles: EI, en: '.fila span svg' },
  { id: 'asuntos-agregar', seccion: 'asuntos', t: 'Agregar un tema', texto: 'Registra una observación, consulta, definición o dato por reunir. Empieza como interno.', roles: E, en: '.titulo .acciones .boton' },
  { id: 'asuntos-notas', seccion: 'asuntos', t: 'Notas internas', texto: 'Dentro de cada tema, ECOM e IALAB pueden dejar notas que FONPLATA no ve.', roles: EI },

  { id: 'datos-avance', seccion: 'datos', t: 'Datos completos', texto: 'Cuenta cuántos datos ya están completos y confirmados.', en: '.medidor' },
  { id: 'datos-lista', seccion: 'datos', t: 'Datos por completar', texto: 'Toque un renglón para ver qué se pide y qué se cargó.', edita: 'Puede guardar una parte y seguir después. Cuando el dato sea definitivo, marque «Está completo y confirmado».', en: '.lista.grande' },
  { id: 'datos-fuente', seccion: 'datos', t: 'Fuente del dato', texto: 'Cada dato indica de qué documento o área salió y en qué fecha.' },

  { id: 'asistente-revisar', seccion: 'asistente', t: 'Revisar el proyecto', texto: 'Inicia una revisión completa. Demora uno o dos minutos y el resultado queda guardado. Verifique cada hallazgo antes de usarlo.', en: '.titulo .acciones .boton' },
  { id: 'asistente-pregunta', seccion: 'asistente', t: 'Pregunta al asistente', texto: 'Sirve para analizar un punto a fondo. No escriba datos personales. Para dudas rápidas conviene el chat.', en: '.formulario' },
  { id: 'asistente-hallazgos', seccion: 'asistente', t: 'Pedidos preparados', texto: 'Cada hallazgo puede traer un pedido listo para copiar y enviar.', edita: '«Agregar a pendientes» lo suma a Observaciones como interno.', en: '.acciones.pedido' },

  { id: 'plan-filtros', seccion: 'plan', t: 'Filtro por componente', texto: 'Elija un componente para ver solo sus actividades, productos y metas.', en: '.filtros' },
  { id: 'plan-cronograma', seccion: 'plan', t: 'Cronograma', texto: 'Cada barra va del mes de inicio al mes de cierre de una actividad, contados desde que empieza la ejecución. El color indica el estado.', edita: 'El estado se cambia en la última columna.', en: '[data-foco=cronograma]' },
  { id: 'plan-productos', seccion: 'plan', t: 'Productos a entregar', texto: 'Lista los entregables con su responsable y su estado, de pendiente a aprobado.', edita: 'Toque «Sin respaldo» para cargar el documento. El estado «Aprobado» se habilita cuando otra persona aprueba ese respaldo.', en: '[data-foco=productos]' },
  { id: 'plan-metas', seccion: 'plan', t: 'Metas', texto: 'Muestra el valor alcanzado en cada indicador y de dónde sale. La plataforma lo calcula sola.', edita: 'Las que suman respaldos se completan cargando el documento y la cantidad.', en: '[data-foco=metas]' },
  { id: 'plan-riesgos', seccion: 'plan', t: 'Riesgos', texto: 'Cada riesgo indica su nivel y cómo se previene.', edita: 'El nivel se cambia desde cada renglón.', en: '[data-foco=riesgos]' },

  { id: 'presupuesto-distribucion', seccion: 'presupuesto', t: 'Distribución por componente', texto: 'Muestra qué parte del presupuesto lleva cada componente.', en: '[data-foco=distribucion]' },
  { id: 'presupuesto-ejecucion', seccion: 'presupuesto', t: 'Ejecución por rubro', texto: 'Compara lo previsto con lo gastado, en dólares.', edita: 'Cargue el comprobante de cada gasto desde su rubro. Suma cuando otra persona lo aprueba.', en: '[data-foco=ejecucion]' },
  { id: 'presupuesto-perfil', seccion: 'presupuesto', t: 'Desembolsos según el perfil', texto: 'Muestra cada tramo, sus requisitos y si está previsto, solicitado o recibido.', edita: 'El estado se cambia desde cada tramo. Para pasarlo a solicitado tienen que estar cumplidos todos sus requisitos.', en: '[data-foco=perfil]' },
  { id: 'presupuesto-propuesta', seccion: 'presupuesto', t: 'Propuesta en revisión', texto: 'Una distribución alternativa de los desembolsos que todavía no está validada.', edita: 'La casilla decide si FONPLATA puede verla.', en: '[data-foco=propuesta]' },

  { id: 'presupuesto-banco', seccion: 'presupuesto', t: 'Equivalencia con la propuesta del Banco', texto: 'Relaciona los cuatro componentes del perfil con los tres del Banco y muestra la diferencia de montos. FONPLATA no la ve.', roles: EI, en: '[data-foco=banco]' },

  { id: 'evidencias-cobertura', seccion: 'evidencias', t: 'Productos con respaldo', texto: 'Cuenta cuántos productos comprometidos ya tienen un documento aprobado.', en: '[data-foco=cobertura]' },
  { id: 'evidencias-lista', seccion: 'evidencias', t: 'Respaldos', texto: 'Cada uno abre el documento original e indica quién lo cargó y quién lo revisó.', edita: 'Se aprueban u observan desde acá. Quien cargó un respaldo no puede aprobarlo.', en: '[data-foco=lista]' },
  { id: 'evidencias-cargar', seccion: 'evidencias', t: 'Cargar un respaldo', texto: 'ECOM e IALAB los cargan desde el producto o la meta, en Plan de trabajo. ECOM carga además los comprobantes de gasto y los requisitos, en Presupuesto. Se sube un archivo (PDF, JPG, PNG, WebP, Word o Excel, hasta 20 MB), se pega un enlace o se escanea con la cámara. Al escanear se arma un PDF, se lee el texto y se proponen el nombre y la fecha; hay que controlarlos.', roles: EI },

  { id: 'pilotos-lista', seccion: 'pilotos', t: 'Experiencias del piloto', texto: 'Cada experiencia compara los promedios sin IA y con IA, y dice si cumple la mejora comprometida.', edita: 'Se da por evaluada cuando la muestra está completa. Desde ese momento no se modifica.', en: '[data-foco^="piloto:"]' },
  { id: 'pilotos-mediciones', seccion: 'pilotos', t: 'Mediciones', texto: 'En «Mediciones y datos» se fija la muestra y se carga cada actuación con su tiempo, calidad y fuente. No escriba nombres.', roles: EI, en: '.experiencias article' },

  { id: 'decisiones-registrar', seccion: 'decisiones', t: 'Registrar decisión', texto: 'Se guarda como propuesta. Para aprobarla o rechazarla hace falta el acta, como archivo o como enlace.', roles: E, en: '.titulo .acciones .boton' },
  { id: 'decisiones-lista', seccion: 'decisiones', t: 'Decisiones del comité', texto: 'Toque una para leer su fundamento, su acta y su plazo.', edita: 'Una decisión tomada no se modifica: solo se marca si se cumplió y si FONPLATA la ve.', en: '[data-foco=lista]' },

  { id: 'formacion-sedes', seccion: 'formacion', t: 'Ediciones', texto: 'Elija la sede del curso que quiere ver.', en: '.filtros' },
  { id: 'formacion-edicion', seccion: 'formacion', t: 'Resumen de la edición', texto: 'Muestra cuántas personas participan y, si ya hay encuentros, cuántas alcanzan la asistencia mínima.', edita: 'Acá también se cambian la asistencia mínima, la nota mínima y el estado, se agregan fechas y se indica si el curso suma a las metas.', en: '[data-foco^="edicion:"]' },
  { id: 'formacion-qr', seccion: 'formacion', t: 'Asistencia con QR', texto: 'Muestra un código en la pantalla del aula. Cada persona lo escanea con su teléfono, escribe su DNI y queda presente, sin necesidad de usuario. El código cambia cada 30 segundos y el registro se cierra solo.', roles: EI, en: '[data-foco^="qr:"]' },
  { id: 'formacion-asistencia', seccion: 'formacion', t: 'Asistentes por encuentro', texto: 'Compara cuántas personas fueron a cada encuentro.', en: '[data-foco^="asistencia:"]' },
  { id: 'formacion-cantidad', seccion: 'formacion', t: 'Personas según encuentros asistidos', texto: 'Muestra cuántas personas fueron a 0, 1, 2 o más encuentros. En color pleno, quienes alcanzan la asistencia mínima.', en: '[data-foco^="cantidad:"]' },
  { id: 'formacion-municipios', seccion: 'formacion', t: 'Municipio de origen', texto: 'Muestra de dónde vienen los participantes.', en: '[data-foco^="municipios:"]' },
  { id: 'formacion-organismos', seccion: 'formacion', t: 'Organismo', texto: 'Muestra en qué organismos trabajan los participantes.', en: '[data-foco^="organismos:"]' },
  { id: 'formacion-nomina', seccion: 'formacion', t: 'Nómina', texto: 'Busque y filtre personas, vea su asistencia y descargue la lista en una planilla.', edita: 'Toque los cuadros para marcar presente o ausente. «Cargar planilla» suma muchas personas o notas a la vez, y «Certificar» emite los certificados de quienes cumplen los requisitos. Se descargan en PDF, uno o todos juntos, con un QR que permite comprobar que son auténticos.', roles: EI, en: '[data-foco^="nomina:"]' },
  { id: 'formacion-nueva', seccion: 'formacion', t: 'Nueva edición', texto: 'Crea un curso con su sede y su año. Después se cargan las fechas y las personas.', roles: E, en: '.titulo .acciones .boton' },

  { id: 'informes-nuevo', seccion: 'informes', t: 'Nuevo informe', texto: 'Crea un borrador con los datos vigentes. Después la IA lo redacta, lo revisa y controla sus cifras.', roles: EI, en: '.titulo .acciones .boton' },
  { id: 'informes-lista', seccion: 'informes', t: 'Lista de informes', texto: 'Toque un informe para leerlo, imprimirlo o guardarlo en PDF. En los presentados se puede acusar recibo, aprobar u observar.', en: '.titulo + .panel' },
  { id: 'informes-redaccion', seccion: 'informes', t: 'Redacción con IA', texto: 'Escribe el informe con los datos de la plataforma. Cada párrafo muestra sus fuentes y se marcan las cifras sin respaldo. En cada sección puede editar o pedir un cambio.', roles: EI, en: '[data-foco=redaccion],[data-foco=control]' },
  { id: 'informes-acciones', seccion: 'informes', t: 'Acciones del informe', texto: 'Permite imprimir o guardar en PDF. En un borrador también se actualizan los datos, se recuperan versiones y se presenta. Una vez presentado no se modifica.', en: '.barra .acciones' },
  { id: 'informes-recepcion', seccion: 'informes', t: 'Recepción', texto: 'Quien recibe el informe acusa recibo, lo aprueba o escribe observaciones.', en: '.hoja ~ .panel' },

  { id: 'mensajes-nuevo', seccion: 'mensajes', t: 'Escribir un mensaje', texto: 'Inicia una conversación nueva con las personas que elija o con instituciones completas. Las consultas de los inscriptos llegan a ECOM e IALAB.', en: '.titulo .acciones .boton' },
  { id: 'mensajes-lista', seccion: 'mensajes', t: 'Conversaciones', texto: 'Las más recientes aparecen primero, y un punto marca las que no leyó. Una conversación entre personas la leen solo sus participantes.', en: '.correo' },
  { id: 'mensajes-pendientes', seccion: 'mensajes', t: 'Mis acciones pendientes', texto: 'Reúne lo que le pidieron en todas las conversaciones, ordenado por plazo. Toque una para abrirla.', roles: T, en: '[data-foco=acciones]' },
  { id: 'mensajes-accion', seccion: 'mensajes', t: 'Pedir una acción', texto: 'Dentro de una conversación, asigna una tarea a una persona con un plazo. Recibe un aviso, y otro cuando se acerca la fecha. La marca como hecha quien la tiene a cargo o quien la pidió.', roles: T, en: '.correo .mas' },
  { id: 'mensajes-filtros', seccion: 'mensajes', t: 'Filtro por destinatarios', texto: 'Muestra solo las conversaciones con esos participantes.', en: '.filtros' },

  { id: 'novedades-publicar', seccion: 'novedades', t: 'Publicar novedad', texto: 'Publica un aviso para todos los inscriptos o para los de una edición. No envía correos.', roles: E, en: '.titulo .acciones .boton' },
  { id: 'novedades-lista', seccion: 'novedades', t: 'Avisos publicados', texto: 'Los más recientes aparecen primero.', edita: '«Copiar correos» copia las direcciones de los destinatarios para avisarles por su correo.', en: '.titulo ~ .panel' },

  { id: 'usuarios-crear', seccion: 'usuarios', t: 'Crear usuario', texto: 'Elija el rol y el nombre de usuario. La plataforma muestra una única vez la contraseña provisoria, para que usted la entregue.', en: '.titulo .acciones .boton' },
  { id: 'usuarios-lista', seccion: 'usuarios', t: 'Usuarios', texto: 'Muestra el último ingreso de cada persona. Desde cada renglón se cambia el rol, se suspende el acceso o se restablece la contraseña.', en: '.titulo ~ .panel' },
  { id: 'registro-lista', seccion: 'registro', t: 'Registro de cambios', texto: 'Muestra momento, persona, acción y elemento modificado. No se puede editar.', en: '.titulo ~ .panel' },

  { id: 'curso-encuentros', seccion: 'curso', t: 'Encuentros y asistencia', texto: 'Muestra cada fecha y si figura presente. Debajo indica si alcanza la asistencia mínima, su nota y su certificado, que se descarga en PDF. Si algo no es correcto, avise desde Mensajes.', en: '.titulo ~ .panel' },
  { id: 'cuenta-clave', seccion: 'cuenta', t: 'Cambiar la contraseña', texto: 'Escriba dos veces la contraseña nueva, de al menos 10 caracteres.', en: '[data-foco=clave]' },
  { id: 'cuenta-aplicacion', seccion: 'cuenta', t: 'Instalar la aplicación', texto: 'La plataforma se instala como una aplicación, con su propio ícono. En iPhone y iPad es necesario para recibir avisos: en Safari, toque Compartir y «Agregar a inicio».', en: '[data-foco=aplicacion]' },
  { id: 'cuenta-avisos', seccion: 'cuenta', t: 'Avisos', texto: 'Actívelos en cada dispositivo donde los quiera recibir. Llegan aunque la aplicación esté cerrada y no muestran el texto de los mensajes. También puede elegir de qué recibirlos y quitar un dispositivo perdido.', en: '[data-foco=avisos]' },
]

/** Paradas del recorrido de primer ingreso, en orden. */
export const RECORRIDOS: Record<RolGuia, string[]> = {
  admin: ['menu', 'tablero-estado', 'tablero-hoy', 'alertas-lista', 'asuntos-lista', 'datos-lista', 'plan-productos', 'presupuesto-perfil', 'evidencias-lista', 'formacion-edicion', 'informes-nuevo', 'mensajes-nuevo', 'usuarios-crear', 'chat', 'ayuda'],
  ecom: ['menu', 'tablero-estado', 'tablero-hoy', 'alertas-lista', 'asuntos-lista', 'datos-lista', 'plan-productos', 'presupuesto-perfil', 'evidencias-lista', 'formacion-edicion', 'informes-nuevo', 'mensajes-nuevo', 'chat', 'ayuda'],
  ialab: ['menu', 'tablero-estado', 'tablero-hoy', 'plan-productos', 'evidencias-lista', 'pilotos-lista', 'formacion-edicion', 'asistente-revisar', 'informes-nuevo', 'mensajes-nuevo', 'chat', 'ayuda'],
  fonplata: ['menu', 'tablero-estado', 'tablero-hoy', 'asuntos-lista', 'plan-productos', 'presupuesto-perfil', 'evidencias-lista', 'informes-lista', 'mensajes-nuevo', 'ayuda'],
  inscripto: ['menu', 'curso-encuentros', 'novedades-lista', 'mensajes-nuevo', 'ayuda'],
}
export const puedeVer = (p: { roles?: RolGuia[] }, rol: RolGuia) => !p.roles || p.roles.includes(rol)
export const explicar = (p: Pieza, rol: RolGuia) => p.edita && E.includes(rol) ? `${p.texto} ${p.edita}` : p.texto

export const QUIEN: Record<RolGuia, string> = { admin: 'administración', ecom: 'equipo ECOM', ialab: 'IALAB', fonplata: 'FONPLATA', inscripto: 'inscriptos' }
/** La misma guía, en texto para la consigna del chat. */
export const guiaParaChat = () => Object.entries(SECCIONES).filter(([k]) => k !== 'curso').map(([k, s]) =>
  `[[${k}]] ${s.t}. ${s.texto} La ven: ${s.roles.map(r => QUIEN[r]).join(', ')}.\n` + PIEZAS.filter(p => p.seccion === k).map(p =>
    `- ${p.en ? `guia:${p.id} ` : ''}${p.t}: ${p.texto}${p.edita ? ` Solo ECOM y administración: ${p.edita}` : ''}${p.roles ? ` Disponible para: ${p.roles.map(r => QUIEN[r]).join(', ')}.` : ''}`).join('\n')).join('\n')
  + `\nEn todas las pantallas:\n` + PIEZAS.filter(p => p.seccion === '*').map(p => `- ${p.t}: ${p.texto}`).join('\n')
