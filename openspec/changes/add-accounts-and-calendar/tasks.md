## 1. Andamiaje del monorepo

- [x] 1.1 Crear `package.json` raíz con `packageManager` fijado, `pnpm-workspace.yaml` con `apps/*` y `packages/*`, y `.gitignore` que excluya `node_modules`, artefactos de build y todo archivo de entorno local
- [x] 1.2 Crear `turbo.json` con las tareas `build`, `dev`, `test`, `lint` y `typecheck`, declarando que `build` depende del `build` de las dependencias
- [x] 1.3 Crear `packages/tsconfig` con las configuraciones base compartidas y `tsconfig.base.json` en la raíz
- [x] 1.4 Crear `packages/contracts` con solo esquemas y tipos compartidos, sin acceso a entorno, a Node ni al DOM
- [x] 1.5 Configurar ESLint y Prettier a nivel de monorepo, incluyendo una regla que prohíba leer variables de entorno fuera de los módulos de configuración
- [x] 1.6 Crear `docker-compose.yml` con el servicio de Postgres para desarrollo local
- [x] 1.7 Verificar que `pnpm install` y `pnpm typecheck` se ejecutan sin errores en el monorepo vacío

## 2. Configuración de la API

- [x] 2.1 Crear `apps/api` con su `package.json`, `tsconfig.json` y las dependencias base
- [x] 2.2 Escribir el esquema de validación cubriendo los grupos `app`, `http`, `db`, `auth.password`, `auth.session`, `auth.registrationCode`, `auth.rateLimit`, `auth.tokenPepper`, `access.adminEmails`, `calendar`, `logging` y `features`
- [x] 2.3 Escribir los valores por defecto seguros de desarrollo, dejando sin valor por defecto los secretos —incluido el secreto de servidor con el que se calculan los resúmenes— y los correos de administrador
- [x] 2.4 Validar que la credencial de la cuenta de servicio es interpretable durante el arranque, sin reproducir su contenido en los mensajes de error
- [x] 2.5 Escribir el punto de entrada de configuración: lee el entorno una sola vez, valida, agrega **todos** los errores en un único informe sin valores secretos, y expone un objeto tipado de solo lectura
- [x] 2.6 Hacer que el arranque falle si no hay ningún correo de administrador declarado
- [x] 2.7 Escribir `apps/api/.env.example` con todas las claves reconocidas, comentadas y con valores de ejemplo no sensibles
- [x] 2.8 Añadir pruebas de configuración: variable obligatoria ausente, varias inválidas a la vez, tipo incorrecto, secreto de longitud inválida sin filtrar su valor, credencial de calendario ilegible, y configuración completa válida
- [x] 2.9 Añadir una comprobación automática de que las claves de `.env.example` coinciden con las que declara el esquema

## 3. Base compartida

- [x] 3.1 Definir en `shared/errors/` la jerarquía de errores: no encontrado, no autenticado, prohibido, entrada inválida, conflicto, límite excedido y servicio externo no disponible, con un único error para todos los rechazos de credenciales
- [x] 3.2 Crear en `shared/logger/` el registro de actividad a partir de `config.logging`, ocultando cabeceras de autorización, cookies y secretos
- [x] 3.3 Crear en `shared/db/` el cliente de Prisma a partir de `config.db`, con cierre ordenado y comprobación de disponibilidad
- [x] 3.4 Declarar en `shared/agent/` los contratos `LlmPort`, `AgentTool` y `ToolPack`, sin implementación, incluyendo en `ToolContext` la identidad de quien solicita la operación y el acceso al calendario
- [x] 3.5 Verificar que `shared/agent/` no importa ninguna dependencia externa salvo `zod` y `@app/contracts`

## 4. Esquema de datos y base de pruebas

- [x] 4.1 Escribir el esquema de Prisma con `User`, `AccessGrant`, `RegistrationCode` y `Session`, almacenando de los códigos y de las sesiones únicamente su resumen con clave
- [x] 4.2 Declarar las restricciones que sostienen la corrección: unicidad del correo, unicidad de los resúmenes, marcas de caducidad y borrado en cascada de las sesiones al eliminar una cuenta
- [x] 4.3 Generar y aplicar la migración inicial contra el Postgres de desarrollo
- [x] 4.4 Preparar la base de datos de pruebas: su plantilla de entorno versionada, la aplicación de migraciones antes de la suite y la limpieza entre casos
- [x] 4.5 Declarar el servicio de Postgres necesario para que `pnpm test` funcione en integración continua

## 5. Credenciales y secretos

- [x] 5.1 Implementar en `shared/crypto/` el hashing de contraseñas con Argon2id, con sal por cuenta y parámetros de coste desde configuración
- [x] 5.2 Implementar la generación de códigos de registro aleatorios y su resumen con clave para almacenamiento
- [x] 5.3 Implementar la generación del valor de sesión de 256 bits y su resumen con clave
- [x] 5.4 Implementar la comparación de resúmenes en tiempo constante
- [x] 5.5 Añadir pruebas puras: la misma contraseña produce valores almacenados distintos, la verificación acepta la correcta y rechaza la incorrecta, un código alterado no valida, y el mismo valor con otro secreto de servidor produce un resumen distinto

## 6. Módulo `users`

- [x] 6.1 Definir en `users.types.ts` la forma pública de una persona, sin ningún dato derivado de su contraseña
- [x] 6.2 Implementar en `users.service.ts` la consulta por correo y por identificador, y la creación de la cuenta
- [x] 6.3 Implementar la resolución del rol al crear una cuenta: administrador si su correo está declarado en configuración, miembro en caso contrario
- [x] 6.4 Implementar la reconciliación de roles al arrancar, degradando a miembro a quien salga de la lista declarada
- [x] 6.5 Añadir pruebas del servicio contra la base de datos de pruebas

## 7. Módulo `access`

- [x] 7.1 Implementar en `access.service.ts` la autorización de un correo, que genera el código y lo devuelve una sola vez
- [x] 7.2 Implementar la emisión de un código nuevo, invalidando el anterior
- [x] 7.3 Implementar la revocación de un acceso, que invalida los códigos pendientes y cierra todas las sesiones de esa persona
- [x] 7.4 Impedir que un administrador se revoque a sí mismo o revoque a un administrador sembrado
- [x] 7.5 Implementar la consulta de los accesos concedidos, sin exponer códigos ni datos derivados de contraseñas
- [x] 7.6 Implementar el consumo de un solo uso de los códigos y la purga de los caducados
- [x] 7.7 Escribir `access.schemas.ts` con la validación de entrada de cada operación
- [x] 7.8 Escribir `access.controller.ts` y `access.routes.ts`: consultar accesos, autorizar correo, emitir código nuevo y revocar
- [x] 7.9 Añadir pruebas del servicio contra la base de datos de pruebas

## 8. Módulo `auth`

- [x] 8.1 Implementar la creación de cuenta canjeando un código, con validación de la contraseña mínima
- [x] 8.2 Hacer que los rechazos del registro sean indistinguibles entre correo no autorizado, código incorrecto, caducado o ya canjeado
- [x] 8.3 Implementar el acceso con correo y contraseña, con respuestas indistinguibles entre cuenta inexistente, contraseña incorrecta y acceso revocado
- [x] 8.4 Implementar la limitación de intentos fallidos consecutivos por dirección, según configuración
- [x] 8.5 Implementar el restablecimiento de contraseña canjeando un código, cerrando todas las sesiones de la cuenta
- [x] 8.6 Implementar el cambio de contraseña por la propia persona, conservando su sesión actual y cerrando las demás
- [x] 8.7 Implementar la emisión de sesión, su validación, la consulta del usuario actual con su rol y el cierre de sesión
- [x] 8.8 Implementar la revocación masiva de sesiones por usuario y la purga de las caducadas
- [x] 8.9 Escribir `auth.middleware.ts` con el intermediario de sesión, que valida la cookie y resuelve persona y rol antes de la lógica de negocio, y el que exige rol de administrador
- [x] 8.10 Escribir `auth.schemas.ts` con la validación de entrada de cada operación
- [x] 8.11 Escribir `auth.controller.ts` y `auth.routes.ts`: registro, acceso, restablecimiento, cambio de contraseña, usuario actual y cierre de sesión
- [x] 8.12 Añadir pruebas del servicio contra la base de datos de pruebas

## 9. Módulo `calendar`

- [x] 9.1 Escribir `calendar.client.ts` como única pieza que construye el cliente de Google, con la credencial y el identificador de calendario tomados de la configuración
- [x] 9.2 Implementar en `calendar.service.ts` la comprobación de conexión, distinguiendo acceso correcto, problema de permisos, calendario inexistente y fallo temporal
- [x] 9.3 Traducir los errores del proveedor a las categorías definidas, sin propagar sus estructuras internas
- [x] 9.4 Añadir pruebas que sustituyen `calendar.client.ts` con `vi.mock`, una por cada categoría de error

## 10. Módulo `health`

- [x] 10.1 Implementar en `health.service.ts` la comprobación de la base de datos y la del calendario
- [x] 10.2 Escribir `health.controller.ts` y `health.routes.ts`, exponiendo el estado de ambas sin revelar detalles internos
- [x] 10.3 Añadir pruebas de la ruta con el calendario accesible e inaccesible

## 11. Ensamblaje HTTP

- [x] 11.1 Componer `app.ts` con cabeceras de seguridad, orígenes permitidos desde configuración con credenciales habilitadas, y registro de peticiones
- [x] 11.2 Implementar la verificación del origen en las rutas que modifican estado
- [x] 11.3 Implementar la limitación de frecuencia en las rutas de registro y acceso
- [x] 11.4 Fijar los atributos de la cookie de sesión —ámbito, restricción entre sitios y exigencia de canal cifrado— exclusivamente desde configuración
- [x] 11.5 Implementar el manejador de errores centralizado que traduce los errores a estados HTTP sin filtrar detalles internos
- [x] 11.6 Registrar las rutas de cada módulo en un único router raíz, aplicando la guardia de administrador a todas las rutas de administración
- [x] 11.7 Verificar que ningún controlador consulta la base de datos y que ningún servicio recibe `req` o `res`

## 12. Arranque de la API

- [x] 12.1 Escribir `main.ts`: valida configuración, comprueba la base de datos, reconcilia los roles de administrador, comprueba el calendario registrando el resultado sin impedir el arranque, escucha y cierra de forma ordenada ante la señal de terminación
- [x] 12.2 Comprobar manualmente que arrancar sin una variable obligatoria termina el proceso antes de escuchar

## 13. Frontend

- [x] 13.1 Crear `apps/web` con Vite, React, TypeScript y Tailwind
- [x] 13.2 Escribir su módulo de configuración validado y su `.env.example`
- [x] 13.3 Implementar el cliente HTTP que envía credenciales y trata la respuesta de no autenticado
- [x] 13.4 Implementar la pantalla de acceso con correo y contraseña
- [x] 13.5 Implementar la pantalla de registro que pide correo, código y contraseña, con mensajes que orienten sin revelar el estado del sistema
- [x] 13.6 Implementar la pantalla de restablecimiento de contraseña mediante código
- [x] 13.7 Implementar la protección de rutas que redirige a la pantalla de acceso sin sesión
- [x] 13.8 Implementar la pantalla de administración de accesos: relación de autorizados, autorizar correo, emitir código nuevo y revocar, con el código visible una sola vez y una acción para copiarlo
- [x] 13.9 Ocultar la pantalla de administración a quien no tenga rol de administrador
- [x] 13.10 Implementar la vista principal autenticada con el perfil, el rol, el cierre de sesión y el cambio de contraseña
- [x] 13.11 Añadir el marcador visible de la interfaz de chat que llegará en la fase siguiente

## 14. Pruebas de extremo a extremo

- [ ] 14.1 Preparar el arnés de pruebas de la API: base de datos de pruebas y `calendar.client.ts` sustituido por un falso
- [ ] 14.2 Probar el recorrido completo: administrador sembrado crea cuenta, autoriza un correo, y esa persona se registra con el código
- [ ] 14.3 Probar que un código no puede canjearse dos veces, ni caducado, ni con una dirección distinta
- [ ] 14.4 Probar que emitir un código nuevo invalida el anterior
- [ ] 14.5 Probar que los rechazos de registro y de acceso son indistinguibles entre sus distintas causas
- [ ] 14.6 Probar que un miembro recibe rechazo por permisos en cada ruta de administración
- [ ] 14.7 Probar que revocar un acceso invalida las sesiones activas de esa persona de inmediato
- [ ] 14.8 Probar que restablecer la contraseña cierra todas las sesiones, y que cambiarla conserva la actual y cierra las demás
- [ ] 14.9 Probar la limitación de intentos fallidos consecutivos
- [ ] 14.10 Probar que un administrador no puede revocarse a sí mismo ni revocar a un administrador sembrado
- [ ] 14.11 Probar que ninguna respuesta contiene códigos ni datos derivados de contraseñas

## 15. Verificación de la arquitectura

- [ ] 15.1 Añadir una comprobación automática de que no se lee el entorno fuera de los módulos de configuración
- [ ] 15.2 Añadir una comprobación automática de que ningún servicio importa `express` y ningún controlador importa `@prisma/client`
- [ ] 15.3 Añadir ambas comprobaciones a la tarea de verificación del monorepo

## 16. Despliegue

- [ ] 16.1 Escribir el `Dockerfile` multi-etapa de la API, aplicando las migraciones al arrancar el contenedor
- [ ] 16.2 Configurar el build del frontend para su plataforma de despliegue
- [ ] 16.3 Escribir el `README.md` con la puesta en marcha desde cero, la creación de la cuenta de servicio y **cómo compartir el calendario con su dirección de correo**
- [ ] 16.4 Documentar en el `README.md` la recomendación de desplegar bajo subdominios hermanos y su efecto sobre los atributos de la cookie
- [ ] 16.5 Documentar en el `README.md` que rotar el secreto de servidor de los resúmenes cierra todas las sesiones e invalida los códigos pendientes

## 17. Cierre

- [ ] 17.1 Ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build` sin errores, vía Bash y con Postgres levantado
- [ ] 17.2 Verificar la puesta en marcha desde cero: clonar, copiar las plantillas de entorno, levantar Postgres, migrar y arrancar
- [ ] 17.3 Recorrer manualmente el flujo completo con un calendario real: crear la cuenta del administrador, autorizar un segundo correo, registrarlo con su código y comprobar que ambos ven el mismo calendario
- [ ] 17.4 Comprobar que la sesión sobrevive al reinicio de la API
- [ ] 17.5 Comprobar que revocar un acceso expulsa a esa persona en su siguiente petición
- [ ] 17.6 Comprobar que arrancar sin haber compartido el calendario con la cuenta de servicio no impide el arranque y queda registrado como advertencia
