# Clarificaciones pendientes — Sprint 0

No asumir una respuesta a los puntos marcados **Requiere aprobación**. Registrar
responsable, fecha y evidencia de la decisión cuando la resuelva el equipo o el
cliente.

| ID | Asunto | Estado | Nota / propuesta para decidir |
| --- | --- | --- | --- |
| C-01 | Proveedor de IA, costo y límite de gasto | Política de costo resuelta; disponibilidad de endpoint realmente gratuito abierta | Aprobado por el usuario el 2026-10-22: presupuesto máximo USD 0, máximo futuro de 3 generaciones de imágenes por usuario al día y OpenRouter como plataforma de acceso. La generación de imágenes queda desactivada hasta hallar y verificar un endpoint realmente gratuito; no llamar modelos de pago ni hacer fallback pagado. La revisión oficial del 2026-10-22 encontró que el router gratuito general de OpenRouter devuelve texto, no imágenes; la guía de generación de imágenes indica que no hay un modelo de imagen con variante `:free`. Hay una discrepancia en el catálogo: una página de Recraft V4.1 Pro `:free` declara salida de imagen sin costo, pero el [listado vigente de endpoints de imágenes](https://openrouter.ai/api/v1/images/models) no la muestra como opción y el [endpoint de Recraft V4.1 Pro](https://openrouter.ai/api/v1/images/models/recraft/recraft-v4.1-pro/endpoints) cotiza USD 0.21 por imagen. No asumir disponibilidad gratuita ni invocar ese endpoint. El plan Free limita modelos gratuitos a 50 solicitudes al día y los controles de presupuesto no están incluidos. Continuar el spike de disponibilidad sin ejecutar llamadas de costo distinto de cero; antes de cualquier prueba con datos sintéticos, comprobar precio y política del proveedor/modelo. No enviar imágenes privadas de clientes hasta revisar la política del proveedor efectivo. HU-14 y HU-31 deben usar AiProvider intercambiable. Fuentes: [modelos gratuitos](https://openrouter.ai/openrouter/free), [guía de generación de imágenes](https://openrouter.ai/blog/tutorials/image-generation-models/), [página Recraft `:free`](https://openrouter.ai/recraft/recraft-v4.1-pro:free), [privacidad de OpenRouter](https://openrouter.ai/privacy), [límites del plan](https://openrouter.ai/pricing/). |
| C-02 | Respaldos: destino, frecuencia y retención | Parcialmente aprobado; responsable confirmado, operación pendiente | Aprobado: Google Drive compartido, respaldo semanal y retención de 30 días. La copia de Storage debe incluir todos los archivos de todos los buckets. El usuario informó el 2026-10-23 que ya creó el Drive y confirmó a Jhancarlos Gonzalez como responsable de realizar y verificar las copias semanales. Se conserva el nombre previsto `ValdraStoreRespaldos`, pero falta confirmar la ruta exacta donde quedó esa carpeta y el acceso compartido. El cifrado, la modalidad de ejecución (manual o automatizada) y la ruta padre continúan pendientes; no asumir ninguna. La prueba de restauración se hará en un entorno local aislado, sin sobrescribir el proyecto actual. Falta concretar la copia separada de PostgreSQL (pg_dump) y el procedimiento para copiar Storage. |
| C-03 | Hosting inicial | Resuelta: Vercel Hobby gratuito solo para alojar la demo académica no comercial | El usuario ratificó el 2026-10-23 que Vercel se usará solo para alojar la demo y no se contratarán planes ni servicios pagos. No hay decisiones pendientes de Vercel para iniciar desarrollo; los límites técnicos de funciones y carga se revisan al preparar el despliegue. Fuentes: [plan Hobby](https://vercel.com/docs/plans/hobby), [límites de funciones](https://vercel.com/docs/functions/limitations). |
| C-04 | Alcance de HU-28 | Resuelta parcialmente: alternativa manual aprobada por el cliente | Alexander Guerrero aprobó el 2026-10-23 que, cuando cambia el estado, el administrador abra un enlace wa.me con el mensaje prellenado y lo envíe manualmente. wa.me no envía mensajes automáticamente; no integrar WhatsApp Business. Implementar la alternativa aprobada al trabajar HU-28. |
| C-05 | Política de imágenes | Aprobada para el prototipo; compatibilidad técnica pendiente | Aprobado para validar en el spike: máximo 10 MB por archivo; JPEG, PNG o WebP; enlaces firmados con vigencia de 15 minutos; eliminar propuestas de IA no aprobadas después de 30 días. Referencias, propuestas y mockups privados; solo catálogo público. El spike debe confirmar que Payload/Supabase Storage soporta estos límites. |
| C-06 | Participación de Andrés en Sprint 0 | Resuelta: disponible | El equipo confirmó el 2026-10-22 que Andrés participará en las tareas del Sprint 0. |
| C-07 | Inclusión de HU-31 en el alcance comprometido | Resuelta: aprobada por el cliente | El equipo confirmó el 2026-10-22 la aprobación del cliente para incluir HU-31. Se conserva su prioridad Could según Notion. |
| C-08 | Compatibilidad Payload S3 y carga directa firmada con Supabase Storage | Flujo feliz integrado comprobado; comprobaciones de seguridad y límites pendientes | El 2026-10-23 se configuró `@payloadcms/storage-s3` en Payload con carga directa, descarga firmada de lectura configurada a 900 segundos y colección temporal solo para administradores. La migración `20261023_174312` se revisó y aplicó; la tabla tiene RLS y no concede lectura a `anon`, `authenticated` ni `service_role`. Sin revelar valores, se confirmó que las variables S3 necesarias están presentes en `.env.local`. Con datos sintéticos, PUT firmado usando `If-None-Match: *` y GET firmado devolvieron 200, los bytes coincidieron, la lectura anónima devolvió 403 y el objeto temporal se borró. Un preflight OPTIONS para origen `http://localhost:3000`, método PUT y encabezados `content-type,if-none-match` devolvió 200; no se necesita configurar `PutBucketCors` para esta prueba. El GET sin sesión a `/api/private-spike-media?limit=1` devolvió 403. El administrador también subió y previsualizó en Payload una imagen WebP de 29 096 bytes (1080×1080). Faltan la expiración efectiva, probar denegación a un cliente autenticado sin rol admin, validar límites MIME/tamaño y borrar mediante Payload. La vigencia de la URL de carga sigue pendiente. CORS no es un control de autorización. Fuentes: [compatibilidad S3 de Supabase](https://supabase.com/docs/guides/storage/s3/compatibility), [autenticación S3](https://supabase.com/docs/guides/storage/s3/authentication), [adaptador S3 de Payload](https://payloadcms.com/docs/upload/storage-adapters). |
| C-09 | Validación de conexión al proyecto Supabase | Resuelta para aplicación y migraciones | Proyecto `pfvhzecrervwtsetspqq` (`ValdraStore`), activo, PostgreSQL 17.11. El 2026-10-23 `DATABASE_URL` y `DATABASE_URL_MIGRATIONS` por Supavisor Session Pooler (5432), TLS `verify-full` y CA respondieron `postgres`. Payload aplicó la migración `20261023_165324`; `getPayload.find` leyó la colección vacía `products`. La conexión directa publica IPv6 y la ruta local falló; no se activará el complemento IPv4 pago. `.env.local` y `.env` están ignorados por Git. |
| C-10 | Estructura integrada de la aplicación | Resuelta: aprobada | El equipo aprobó el 2026-10-22 una aplicación Next.js con Payload integrado, tres capas lógicas y sin un servicio API desplegable separado. |
| C-11 | Ratificación de la constitución | Resuelta: ratificada | Los cinco integrantes ratificaron la constitución 0.1.0 el 2026-10-22. |
| C-12 | Herramienta de lint y formato | Resuelta: Biome aprobado e instalado/configurado/verificado | El equipo eligió Biome para lint y formato, en reemplazo de ESLint 9 y Prettier. `@biomejs/biome` está fijado a 2.6.2 en `package.json` y `pnpm-lock.yaml`; `biome.json` y los comandos de pnpm están configurados. `pnpm check` se ejecuta al actualizar el scaffold. |
| C-13 | Moneda para precios del catálogo Payload | Resuelta: COP | El usuario aprobó COP el 2026-10-22. El plugin está configurado con `defaultCurrency: "COP"`, «Peso colombiano», símbolo `$` y cero decimales de presentación según CLDR. No se han cargado productos o precios; esta decisión no habilita pagos ni checkout. |
| C-14 | Exposición de tablas Payload en Data API y RLS | Protegidas por permisos y RLS | El 2026-10-23 la migración base revocó privilegios predeterminados de tablas, secuencias y funciones creadas por `postgres` en `public` para `anon`, `authenticated`, `service_role` y `PUBLIC`; habilitó RLS en las 20 tablas Payload y revocó EXECUTE público de `public.rls_auto_enable()`. El trigger `ensure_rls` siguió activo y habilitó RLS al crear las tablas. Consulta posterior confirmó que esos roles no tienen lectura/escritura sobre las tablas. El toggle global de Data API no se cambió. Los avisos `rls_enabled_no_policy` de Supabase son informativos y esperados: la API de Supabase no tiene políticas de acceso a esos datos; Payload es la única capa de negocio. |
| C-15 | Canal de correo saliente para HU-03 | Resuelta: Brevo, pendiente de credenciales | El usuario aprobó Brevo (plan gratuito, 300 correos al día) el 2026-10-26. Supabase no expone credenciales SMTP utilizables: su servicio integrado solo entrega a correos del equipo del proyecto, con 2 mensajes por hora y únicamente para Supabase Auth, que este proyecto no usa. Payload envía con `@payloadcms/email-nodemailer` mediante variables `SMTP_*` de servidor, de modo que el proveedor es intercambiable. Falta crear la cuenta, verificar el remitente y cargar `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` y `SMTP_FROM_ADDRESS` en `.env.local`. Mientras no existan, Payload escribe los correos en la consola y el criterio 1 de HU-03 no se considera cumplido. |
| C-16 | Protección del cambio de correo en HU-04 | Resuelta: confirmar contraseña actual | El usuario aprobó el 2026-10-26 que cambiar el correo electrónico exija la contraseña actual, porque ese correo es el identificador de acceso y una sesión robada podría cambiarlo y luego restablecer la contraseña. Se descartó activar `auth.verify`: exigiría correo saliente ya operativo y cambiaría el flujo de registro de HU-01. La regla se aplica en el servidor: además del formulario, el hook `beforeChange` de `customers` rechaza cualquier cambio de correo sin la marca de verificación en el contexto de la petición, que solo puede poner la Server Action. Un administrador sigue editando desde el panel. |
| C-17 | Proveedor y alcance de IA del Sprint 2 (HU-14) | Requiere aprobación; discrepancia con C-01 registrada | Los documentos del Sprint 2 (`sprints/sprint-2/README.md`, `PLAN.md`, `TODO.md`) adoptan **Cloudflare Workers AI** con el modelo `@cf/black-forest-labs/flux-2-klein-4b`, cuenta gratuita de 10.000 neuronos al día y sin fallback pagado (D1), y habilitan la generación de imágenes. Eso difiere de C-01, que fija OpenRouter y mantiene la generación desactivada hasta verificar un endpoint gratuito; la discrepancia se registra aquí y no se asume como aprobada. La prueba técnica del modelo devolvió una imagen de 1024×1024. HU-14 implementa el adaptador `AiProvider` con `CloudflareAiProvider` y un proveedor falso solo para pruebas; no existe fallback pagado, el error de cuota se informa al cliente y la cuota de 3 generaciones por usuario al día queda fuera de esta fase (D7). La idea de diseño no puede estar vacía (D8) y crear la propuesta exige sesión de cliente (D6). Pendiente de aprobación: términos del modelo y política de datos (D2); mientras no haya respuesta se envían solo imágenes sintéticas. Falta también definir la persistencia de propuestas (modelo de datos del Sprint 2 sin aprobar) y la cuota. Al aprobarse esta entrada, actualizar la línea de IA de `AGENTS.md` y cerrar la parte de C-01 que corresponda. |

## Validación local posterior — HU-16 (2026-11-15)

El usuario autorizó en esta conversación una prueba sintética de conservación de
dibujos (pandas/árboles y balón/cancha), y después pidió integrar el ajuste para
verlo en el personalizador. También autorizó crear un cliente sintético y hacer
una segunda prueba con hoodie. Se implementa localmente «Agregar elementos»:
generar únicamente el elemento nuevo y componerlo en la zona elegida sobre la
versión anterior, con salida PNG y sin fallback a regenerar la prenda. Es una
adición a HU-16 autorizada para esta validación, no una aprobación general de envío
de imágenes reales ni de gasto, ni una sustitución del enfoque de generación
inicial de D3. C-17 y las demás decisiones generales pendientes no se cierran con
esta prueba. Evidencia y límites en
`sprints/sprint-2/evidence/HU-16-local-edit-spike.md`.

Después de validar visualmente el hoodie con montaña y sol, el usuario pidió
integrar el resultado y quitar el código anterior que no funcionaba. Se retiraron
los dos caminos de revisión que reconstruían contenido (inpainting y edición
completa); permanecen generación inicial, adición por capa, texto e historial.
La selección libre añade controles para mover y cambiar el tamaño del área.

## Datos de referencia

### HU-28 — discrepancia de criterios en Sprint 4 (2026-12-08)

La consulta del Product Backlog de Notion confirmó a Kevin Burgos como responsable
de HU-28 (5 puntos). Sus criterios aún dicen que el cliente recibe la actualización
y que los fallos de envío quedan registrados. Esto discrepa de C-04 y del plan
aprobado de Sprint 4: el administrador prepara el aviso después de guardar el estado
y lo envía manualmente mediante `wa.me`.

Se implementa ese mecanismo manual aprobado. La aplicación informa errores de
preparación y conserva el estado guardado, pero no puede verificar envío, recepción
ni fallos dentro de WhatsApp. **Pendiente del equipo:** alinear los criterios de Notion
con este alcance; no marcar HU-28 como terminada por comprobar únicamente el enlace.
La implementación y los pasos de aceptación están en
`sprints/sprint-4/evidence/HU-28.md`.

### HU-28 — envío manual documentado; HU-29 — sin despliegue (2026-12-11)

- **HU-28.** Por decisión del usuario del 2026-12-11, los criterios de Notion no se
  modifican; la diferencia queda documentada aquí. El aviso se hizo **de forma manual**
  porque no se pudo automatizar: enviar mensajes sin intervención exige la API de
  WhatsApp Business, prohibida mientras no se aprueben alcance y costo (C-04). Por eso
  el cliente no recibe el aviso automáticamente: el administrador guarda el estado,
  prepara el enlace `wa.me` y pulsa Enviar en WhatsApp. El envío, la entrega y los
  fallos ocurren dentro de WhatsApp y la aplicación no puede registrarlos; sí informa
  los errores al preparar el aviso y conserva el estado guardado.
- **Teléfono del cliente.** El usuario aprobó el 2026-12-11 que el teléfono sea de
  Colombia: 10 dígitos (móvil que empieza por 3 o fijo por 60), con el +57 agregado
  automáticamente si el cliente no lo escribe. Se guarda como `+57 XXX XXX XXXX`; los
  números guardados antes sin indicativo también sirven para el aviso. No se aceptan
  números de otros países ni longitudes distintas.
- **Cancelación por el cliente (ajusta D-05 y D-21 del Sprint 3).** El usuario decidió el
  2026-12-11 que el cliente solo puede cancelar pedidos `pendiente`; desde
  `en_produccion` la prenda ya se está elaborando y el detalle le indica que consulte por
  WhatsApp o correo. El administrador conserva la cancelación desde `en_produccion`. La
  regla se aplica en la interfaz, en la acción de cancelar y en el hook del servidor.
- **Diseño por separado para el administrador (acta del Sprint 3).** Según el usuario, en
  el acta del cierre del Sprint 3 el dueño de Valdra Store pidió que al administrador le
  llegue, además de la prenda con el diseño, el diseño solo, para descargarlo y producirlo
  más fácil. El texto del acta no está en el repositorio; se registra con la fecha en que
  el usuario lo informó (2026-12-11). La IA devuelve la prenda completa y no existe un
  archivo aparte con el diseño, así que el usuario eligió el **recorte automático**: en el
  panel, el pedido ofrece tres PNG generados al momento —diseño sin fondo, recorte
  rectangular con el color de la prenda y prenda con diseño—, sin IA, sin costo, sin
  migración y sin enviar la imagen a servicios externos. Límites conocidos: el recorte
  sin fondo depende de separar el estampado del color de la tela; en telas con pliegues
  marcados puede dejar restos y las partes del diseño del mismo tono que la prenda (por
  ejemplo, rojo oscuro sobre rojo) quedan transparentes. La resolución es la del mockup
  (1024 px). Se descartó generar el diseño aislado con IA (cuota, posible diferencia con
  lo aprobado y C-17 pendiente) y rehacer el flujo para generar primero el diseño (no
  alcanza antes del 15 de diciembre).
- **Arte limpio con IA (2026-12-13, reemplaza el recorte automático como fuente principal).**
  El usuario consideró que el recorte automático no sirve para producción y eligió «IA al
  aprobar»; el mismo día cambió a **generarlo solo desde el panel**, para no cargar al
  cliente ni gastar cuota en cada aprobación. Cuando el administrador pulsa «Generar arte
  limpio con IA» en el pedido (con estado de carga), el servidor recorta la zona del estampado del mockup, la amplía a 1024 px y pide a FLUX.2 [klein] en
  la misma cuenta gratuita de Cloudflare que lo redibuje plano sobre un fondo liso del color
  de la tela; luego se quita ese fondo. Se guarda en `approved_designs.artwork` (migración
  `20261213_120000_approved_design_artwork`, aplicada el 2026-12-13 por pedido del usuario;
  RLS activo y sin privilegios para `anon`, `authenticated` ni `service_role`). Si falla, el
  panel muestra el error, permite reintentar y usa el recorte automático mientras tanto. El
  arte es una reinterpretación de la IA: hay que compararlo con el mockup antes de imprimir.
  Se envía a Cloudflare el mockup aprobado (generado por el mismo proveedor); C-17 sigue
  pendiente.
- **Hallazgo: campo de imagen de FLUX.2 [klein] (2026-12-13).** Workers AI solo usa la
  imagen de referencia si el campo multipart se llama `input_image_0`; con `input_image`
  la ignoraba. El personalizador (HU-14) enviaba `input_image`, así que sus mockups salían
  solo del texto. El usuario aprobó corregirlo el 2026-12-13: la ruta del personalizador y
  el adaptador ahora usan `input_image_0`. Con dos propuestas reales (camiseta negra y
  hoodie beige) la prenda se conserva igual a la foto base y solo se agrega el estampado.
- **Camisetas de Crítico en el catálogo (2026-12-12).** El usuario informó que Crítico
  (critico.com.co) es la marca con la que trabaja el proyecto y pidió traer sus
  estampados. Se cargaron 10 camisetas publicadas en «Camisetas»: 50 Cent, Aventura,
  Billie Eilish, Canserbero, Chayanne, Tupac Shakur, Lionel Messi, Millonarios FC,
  Breaking Bad y Pulp Fiction. Cada una tiene solo la foto plana con el estampado, su
  diseño asociado, $56.000 y tallas S a XL, igual que en la tienda de Crítico. **Pendiente
  del equipo:** dejar constancia escrita de la autorización de Crítico, porque varios
  estampados usan imágenes de artistas, deportistas, series, películas y un club.
- **Ajustes del catálogo (2026-12-12).** A pedido del usuario se movieron a la papelera de
  Payload (restaurables desde el panel) «Camiseta Blanca Oversize», «Camiseta Azul Noche»,
  «Camisa Blanca de Lino» y «Camiseta 11XXPANTIA», con sus tallas; sus pedidos se conservan.
  Se agregaron, con fotos que envió el usuario, «Hoodie Star Wars», «Hoodie Meow» y «Hoodie
  Never Stop» ($89.900, S a XL) y «Gorra Negra Clásica» y «Gorra Blanca Clásica» ($49.900,
  talla única). Precio y material los propuso el equipo técnico y se pueden cambiar en el
  panel. «Star Wars» es una marca registrada de terceros.
- **Despliegue.** Al 2026-12-11 la aplicación no está desplegada y el usuario prevé que
  no se despliegue antes de la entrega por tiempo. La validación de HU-29 (criterio 3,
  «entorno instalado») se hizo en el entorno local (`pnpm dev` con la base Supabase del
  proyecto). **Pendiente del equipo:** dejar constancia de que el criterio de la DoD
  «desplegado en el entorno correspondiente» se cumple con el entorno local.

- Sprint 0: preparación de herramientas, repositorio, base de datos, arquitectura e
  integraciones; sin HU ni funcionalidad de módulos.
- Sprint 0 va del 20 de octubre al 3 de noviembre de 2026 y corre en paralelo con el
  inicio del Sprint 1, según Notion.
- Proyecto: prototipo avanzado, cinco integrantes, entrega máxima el 15 de diciembre
  de 2026.
- Alcance funcional de referencia: HU-01 a HU-29. No implementar pagos ni checkout.
- HU-30: Won't Have según Notion. HU-31: Could, incluida en el alcance tras aprobación
  del cliente confirmada el 2026-10-22.
- Stack elegido por el equipo: una aplicación integrada Next.js + Payload + TypeScript,
  PostgreSQL y Storage en Supabase, Vercel Hobby gratuito solo para hosting no comercial, Payload Auth y migraciones
  Payload, Biome, IA con adaptador intercambiable y wa.me para HU-26/27.
