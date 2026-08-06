## Why

El objetivo del producto es una aplicación de chat donde varias personas conversan con Gemini y
Gemini administra **un único calendario compartido**, propiedad de quien opera la aplicación.

Ese modelo invierte la relación habitual: el calendario no pertenece a cada usuario, sino a la
aplicación. Y eso convierte el control de acceso en el problema central. No hay aislamiento
posible entre usuarios —comparten el mismo calendario por diseño—, así que quien entra puede ver y
modificar los eventos de todos los demás. La pregunta «¿quién puede entrar?» deja de ser un
trámite de registro y pasa a ser la única barrera que protege el calendario.

Este cambio entrega esa base: cuentas, control de acceso administrado, sesiones y la conexión con
el calendario. Sin chat y sin IA todavía, para que el asistente se construya después sobre una
frontera de acceso que ya esté cerrada y probada.

## What Changes

- Se crea el monorepo (pnpm workspaces + Turborepo) con `apps/api`, `apps/web` y
  `packages/contracts`, más el `docker-compose.yml` que levanta Postgres en local.
- Se introduce una **capa de configuración centralizada y validada** en cada aplicación: un único
  módulo lee el entorno, valida con un esquema al arrancar y expone un objeto tipado agrupado por
  dominio. Pasar de desarrollo a producción se convierte en editar configuración, nunca código.
- Se implementa **autenticación con correo y contraseña**. Las contraseñas se almacenan con un
  algoritmo de derivación resistente a fuerza bruta y nunca son recuperables.
- Se implementa un **control de acceso administrado**: una persona con rol de administrador
  autoriza correos desde una pantalla dedicada. Autorizar genera un **código de registro de un
  solo uso** que el administrador entrega a la persona por fuera de la aplicación. Sin código no
  hay registro. El mismo mecanismo restablece una contraseña olvidada.
- Se definen **dos roles**: administrador, que gestiona accesos y usa el chat, y miembro, que solo
  usa el chat.
- El **primer administrador se siembra desde configuración**, porque nadie puede autorizarlo.
- Se añade **gestión de sesión** mediante cookie inaccesible desde JavaScript, con validación en
  cada petición, cierre de sesión y revocación inmediata al retirar un acceso.
- Se implementa la **conexión con un único calendario de Google** mediante una cuenta de servicio
  con permiso de escritura. La credencial vive en configuración y no caduca.
- Se entrega un frontend (Vite + React + Tailwind) con registro, acceso, pantalla de
  administración de accesos, y un marcador visible de la interfaz de chat que llegará después.
- Se añade el empaquetado de despliegue: `Dockerfile` multi-etapa para la API y configuración de
  build del frontend, desplegándose por separado.

Sin cambios que rompan nada: el repositorio está vacío, este es el primer código del proyecto.

## Capabilities

### New Capabilities

- `configuration`: Lectura, validación y exposición de la configuración de cada aplicación. Un
  único punto de acceso al entorno, fallo inmediato y explícito al arrancar si falta algo, y
  ausencia total de valores de entorno escritos en el código.
- `account-auth`: Ciclo de vida de las credenciales de una persona. Registro canjeando un código
  de un solo uso, acceso con correo y contraseña, almacenamiento irreversible de la contraseña y
  restablecimiento mediante un código nuevo.
- `access-control`: Quién puede usar la aplicación y con qué alcance. Autorización de correos por
  parte de un administrador, emisión y canje de códigos de registro, revocación de accesos, y los
  dos roles con sus permisos.
- `session-management`: Continuidad de la identidad entre peticiones. Emisión y validación de la
  sesión, consulta del usuario actual, cierre de sesión y revocación inmediata.
- `calendar-connection`: Acceso de la aplicación al calendario compartido. Credencial única a
  nivel de aplicación, comprobación de disponibilidad y señalización de fallos de forma que el
  consumidor pueda reaccionar.

### Modified Capabilities

Ninguna. No existen especificaciones previas en `openspec/specs/`.

## Impact

**Código nuevo** — el repositorio entero. No hay código existente que modificar.

- `apps/api` — servidor Express con TypeScript, organizado por módulos —`users`, `auth`, `access`,
  `calendar` y `health`—, cada uno con su controlador, su servicio y sus rutas, sobre una base
  compartida de configuración, errores, acceso a datos y cripto.
- `apps/web` — cliente Vite + React + Tailwind.
- `packages/contracts` — esquemas y tipos compartidos entre ambas aplicaciones.

**API HTTP nueva** — estado de salud; registro y acceso; consulta del usuario actual, cierre de
sesión y cambio de contraseña; y las operaciones de administración de accesos, restringidas al rol
de administrador.

**Datos** — esquema inicial de Postgres con las entidades de usuario, autorización de acceso,
código de registro y sesión. Los modelos de conversación y mensajes quedan fuera de este cambio.

**Dependencias externas** — Google Calendar mediante una cuenta de servicio. Requiere un proyecto
en Google Cloud con una cuenta de servicio creada y el calendario compartido con su dirección de
correo otorgándole permiso de escritura.

**Operación** — se introducen dos secretos que nunca se versionan: la clave de la cuenta de
servicio y el secreto de servidor con el que se calculan los resúmenes de las sesiones y de los
códigos de registro. Y un valor de configuración sensible: la lista de correos que arrancan como
administradores.

**Riesgos conocidos** — sin verificación por correo, un código de registro filtrado permite
reclamar una cuenta autorizada; y todos los usuarios comparten el mismo calendario sin aislamiento
posible. Ambos se tratan en `design.md`.

**Fuera de alcance** — el chat, la integración con Gemini y las herramientas de calendario. Esta
entrega deja preparadas las costuras que consumirán, pero no construye ninguna.
