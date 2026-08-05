## 1. Andamiaje del monorepo

- [x] 1.1 Crear `package.json` raíz con `packageManager` fijado, `pnpm-workspace.yaml` con `apps/*` y `packages/*`, y `.gitignore` que excluya `node_modules`, artefactos de build y todo archivo de entorno local
- [x] 1.2 Crear `turbo.json` con las tareas `build`, `dev`, `test`, `lint` y `typecheck`, declarando que `build` depende del `build` de las dependencias
- [x] 1.3 Crear `packages/tsconfig` con las configuraciones base compartidas y `tsconfig.base.json` en la raíz
- [x] 1.4 Crear `packages/contracts` con solo esquemas y tipos compartidos, sin acceso a entorno, a Node ni al DOM
- [x] 1.5 Configurar ESLint y Prettier a nivel de monorepo, incluyendo una regla que prohíba leer variables de entorno fuera de los módulos de configuración
- [x] 1.6 Crear `docker-compose.yml` con el servicio de Postgres para desarrollo local
- [x] 1.7 Verificar que `pnpm install` y `pnpm typecheck` se ejecutan sin errores en el monorepo vacío

## 2. Configuración de la API

- [ ] 2.1 Crear `apps/api` con su `package.json`, `tsconfig.json` y las dependencias base
- [ ] 2.2 Escribir el esquema de validación cubriendo los grupos `app`, `http`, `db`, `auth.password`, `auth.session`, `auth.registrationCode`, `auth.rateLimit`, `access.adminEmails`, `calendar`, `logging` y `features`
- [ ] 2.3 Escribir los valores por defecto seguros de desarrollo, dejando sin valor por defecto los secretos y los correos de administrador
- [ ] 2.4 Validar que la credencial de la cuenta de servicio es interpretable durante el arranque, sin reproducir su contenido en los mensajes de error
- [ ] 2.5 Escribir el punto de entrada de configuración: lee el entorno una sola vez, valida, agrega **todos** los errores en un único informe sin valores secretos, y expone un objeto tipado de solo lectura
- [ ] 2.6 Hacer que el arranque falle si no hay ningún correo de administrador declarado
- [ ] 2.7 Escribir `apps/api/.env.example` con todas las claves reconocidas, comentadas y con valores de ejemplo no sensibles
- [ ] 2.8 Añadir pruebas de configuración: variable obligatoria ausente, varias inválidas a la vez, tipo incorrecto, secreto de longitud inválida sin filtrar su valor, credencial de calendario ilegible, y configuración completa válida

## 3. Capa de dominio

- [ ] 3.1 Definir las entidades `User`, `AccessGrant`, `RegistrationCode` y `Session`, con el rol como parte del usuario
- [ ] 3.2 Definir la jerarquía de errores de dominio: no encontrado, no autenticado, prohibido, entrada inválida, conflicto, límite excedido y servicio externo no disponible
- [ ] 3.3 Definir los puertos de persistencia: repositorios de usuario, autorización de acceso, código de registro y sesión
- [ ] 3.4 Definir los puertos de infraestructura: hashing de contraseñas, generación de secretos, reloj, generador de identificadores, registro de actividad y acceso al calendario
- [ ] 3.5 Declarar en `domain/ports/agent/` los contratos `LlmPort`, `AgentTool` y `ToolPack`, sin implementación, incluyendo en `ToolContext` la identidad de quien solicita la operación
- [ ] 3.6 Verificar que ningún archivo de `domain/` importa dependencias externas

## 4. Persistencia

- [ ] 4.1 Escribir el esquema de Prisma con `User`, `AccessGrant`, `RegistrationCode` y `Session`, almacenando de los códigos únicamente su resumen criptográfico
- [ ] 4.2 Generar y aplicar la migración inicial contra el Postgres de desarrollo
- [ ] 4.3 Crear el cliente de base de datos a partir de la configuración, con cierre ordenado
- [ ] 4.4 Implementar los cuatro repositorios con mapeo explícito de modelos de Prisma a entidades de dominio
- [ ] 4.5 Implementar el consumo de un solo uso de los códigos y la purga de códigos y sesiones caducados
- [ ] 4.6 Implementar la revocación masiva de sesiones por usuario
- [ ] 4.7 Verificar que los tipos de Prisma no aparecen en `domain/` ni en `application/`

## 5. Credenciales y secretos

- [ ] 5.1 Implementar el hashing de contraseñas con Argon2id, con sal por cuenta y parámetros de coste desde configuración
- [ ] 5.2 Implementar la generación de códigos de registro aleatorios y su resumen para almacenamiento
- [ ] 5.3 Implementar la generación del valor de sesión de 256 bits y su resumen SHA-256
- [ ] 5.4 Añadir pruebas: la misma contraseña produce valores almacenados distintos, la verificación acepta la correcta y rechaza la incorrecta, y un código alterado no valida

## 6. Siembra de administradores y control de acceso

- [ ] 6.1 Implementar la resolución del rol al crear una cuenta: administrador si su correo está declarado en configuración, miembro en caso contrario
- [ ] 6.2 Implementar la reconciliación de roles al arrancar, degradando a miembro a quien salga de la lista declarada
- [ ] 6.3 Implementar el caso de uso de autorizar un correo, que genera el código y lo devuelve una sola vez
- [ ] 6.4 Implementar el caso de uso de emitir un código nuevo, invalidando el anterior
- [ ] 6.5 Implementar el caso de uso de revocar un acceso, que invalida códigos pendientes y cierra todas las sesiones de esa persona
- [ ] 6.6 Impedir que un administrador se revoque a sí mismo o revoque a un administrador sembrado
- [ ] 6.7 Implementar el caso de uso de consultar los accesos concedidos, sin exponer códigos ni datos derivados de contraseñas
- [ ] 6.8 Añadir pruebas unitarias de cada caso de uso contra dobles de los puertos

## 7. Cuentas y sesiones

- [ ] 7.1 Implementar la creación de cuenta canjeando un código, con validación de la contraseña mínima
- [ ] 7.2 Hacer que los rechazos del registro sean indistinguibles entre correo no autorizado, código incorrecto, caducado o ya canjeado
- [ ] 7.3 Implementar el acceso con correo y contraseña, con respuestas indistinguibles entre cuenta inexistente, contraseña incorrecta y acceso revocado
- [ ] 7.4 Implementar la limitación de intentos fallidos consecutivos por dirección, según configuración
- [ ] 7.5 Implementar el restablecimiento de contraseña canjeando un código, cerrando todas las sesiones de la cuenta
- [ ] 7.6 Implementar el cambio de contraseña por la propia persona, conservando su sesión actual y cerrando las demás
- [ ] 7.7 Implementar la emisión de sesión, la consulta del usuario actual con su rol, y el cierre de sesión
- [ ] 7.8 Añadir pruebas unitarias de cada caso de uso contra dobles de los puertos, sin red ni base de datos

## 8. Conexión con el calendario

- [ ] 8.1 Implementar el acceso al calendario con la cuenta de servicio, tomando credencial e identificador de calendario de la configuración
- [ ] 8.2 Implementar la comprobación de conexión distinguiendo acceso correcto, problema de permisos, calendario inexistente y fallo temporal
- [ ] 8.3 Traducir los errores del proveedor a las categorías definidas, sin propagar sus estructuras internas
- [ ] 8.4 Ejecutar la comprobación al arrancar, registrando el resultado sin impedir el arranque en caso de fallo
- [ ] 8.5 Exponer el estado del calendario en la comprobación de salud
- [ ] 8.6 Añadir pruebas con un cliente de calendario falso para cada categoría de error

## 9. Capa HTTP

- [ ] 9.1 Componer la aplicación Express con cabeceras de seguridad, orígenes permitidos desde configuración con credenciales habilitadas, y registro de peticiones
- [ ] 9.2 Implementar la verificación del origen en las rutas que modifican estado
- [ ] 9.3 Implementar la limitación de frecuencia en las rutas de registro y acceso
- [ ] 9.4 Implementar la ruta de estado de salud con comprobación de base de datos y de calendario
- [ ] 9.5 Implementar las rutas de registro, acceso, restablecimiento y cambio de contraseña
- [ ] 9.6 Implementar el intermediario de sesión que valida la cookie y resuelve persona y rol antes de la lógica de negocio
- [ ] 9.7 Implementar el intermediario que exige rol de administrador y aplicarlo a todas las rutas de administración
- [ ] 9.8 Implementar las rutas de usuario actual y cierre de sesión
- [ ] 9.9 Implementar las rutas de administración: consultar accesos, autorizar correo, emitir código nuevo y revocar acceso
- [ ] 9.10 Implementar la validación de entrada en el borde y el manejador de errores centralizado que traduce errores de dominio a estados HTTP sin filtrar detalles internos
- [ ] 9.11 Fijar los atributos de la cookie de sesión —ámbito, restricción entre sitios y exigencia de canal cifrado— exclusivamente desde configuración

## 10. Arranque de la API

- [ ] 10.1 Escribir el punto de composición que cablea implementaciones concretas contra los puertos
- [ ] 10.2 Escribir el arranque: valida configuración, comprueba base de datos, reconcilia roles de administrador, comprueba el calendario, escucha y cierra de forma ordenada ante la señal de terminación
- [ ] 10.3 Comprobar manualmente que arrancar sin una variable obligatoria termina el proceso antes de escuchar

## 11. Frontend

- [ ] 11.1 Crear `apps/web` con Vite, React, TypeScript y Tailwind
- [ ] 11.2 Escribir su módulo de configuración validado y su `.env.example`
- [ ] 11.3 Implementar el cliente HTTP que envía credenciales y trata la respuesta de no autenticado
- [ ] 11.4 Implementar la pantalla de acceso con correo y contraseña
- [ ] 11.5 Implementar la pantalla de registro que pide correo, código y contraseña, con mensajes que orienten sin revelar el estado del sistema
- [ ] 11.6 Implementar la pantalla de restablecimiento de contraseña mediante código
- [ ] 11.7 Implementar la protección de rutas que redirige a la pantalla de acceso sin sesión
- [ ] 11.8 Implementar la pantalla de administración de accesos: relación de autorizados, autorizar correo, emitir código nuevo y revocar, con el código visible una sola vez y una acción para copiarlo
- [ ] 11.9 Ocultar la pantalla de administración a quien no tenga rol de administrador
- [ ] 11.10 Implementar la vista principal autenticada con el perfil, el rol, el cierre de sesión y el cambio de contraseña
- [ ] 11.11 Añadir el marcador visible de la interfaz de chat que llegará en la fase siguiente

## 12. Pruebas de integración

- [ ] 12.1 Preparar el arnés de pruebas de la API con un acceso al calendario falso
- [ ] 12.2 Probar el recorrido completo: administrador sembrado crea cuenta, autoriza un correo, y esa persona se registra con el código
- [ ] 12.3 Probar que un código no puede canjearse dos veces, ni caducado, ni con una dirección distinta
- [ ] 12.4 Probar que emitir un código nuevo invalida el anterior
- [ ] 12.5 Probar que los rechazos de registro y de acceso son indistinguibles entre sus distintas causas
- [ ] 12.6 Probar que un miembro recibe rechazo por permisos en cada ruta de administración
- [ ] 12.7 Probar que revocar un acceso invalida las sesiones activas de esa persona de inmediato
- [ ] 12.8 Probar que restablecer la contraseña cierra todas las sesiones, y que cambiarla conserva la actual y cierra las demás
- [ ] 12.9 Probar la limitación de intentos fallidos consecutivos
- [ ] 12.10 Probar que un administrador no puede revocarse a sí mismo ni revocar a un administrador sembrado
- [ ] 12.11 Probar que ninguna respuesta contiene códigos ni datos derivados de contraseñas

## 13. Verificación de la arquitectura

- [ ] 13.1 Añadir una comprobación automática de que no se lee el entorno fuera de los módulos de configuración
- [ ] 13.2 Añadir una comprobación automática de que `domain/` y `application/` no importan Express, Prisma ni las bibliotecas de Google
- [ ] 13.3 Añadir ambas comprobaciones a la tarea de verificación del monorepo

## 14. Despliegue

- [ ] 14.1 Escribir el `Dockerfile` multi-etapa de la API, aplicando las migraciones al arrancar el contenedor
- [ ] 14.2 Configurar el build del frontend para su plataforma de despliegue
- [ ] 14.3 Escribir el `README.md` con la puesta en marcha desde cero, la creación de la cuenta de servicio y **cómo compartir el calendario con su dirección de correo**
- [ ] 14.4 Documentar en el `README.md` la recomendación de desplegar bajo subdominios hermanos y su efecto sobre los atributos de la cookie

## 15. Cierre

- [ ] 15.1 Ejecutar `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build` sin errores, vía Bash
- [ ] 15.2 Verificar la puesta en marcha desde cero: clonar, copiar las plantillas de entorno, levantar Postgres, migrar y arrancar
- [ ] 15.3 Recorrer manualmente el flujo completo con un calendario real: crear la cuenta del administrador, autorizar un segundo correo, registrarlo con su código y comprobar que ambos ven el mismo calendario
- [ ] 15.4 Comprobar que la sesión sobrevive al reinicio de la API
- [ ] 15.5 Comprobar que revocar un acceso expulsa a esa persona en su siguiente petición
- [ ] 15.6 Comprobar que arrancar sin haber compartido el calendario con la cuenta de servicio no impide el arranque y queda registrado como advertencia
