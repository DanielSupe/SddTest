## Context

Repositorio vacío: no hay código previo ni convenciones establecidas por uso. Todas las decisiones
estructurales se toman aquí y condicionan las fases siguientes (chat con Gemini, y herramientas de
calendario).

Motivación en `proposal.md` — Why. Requisitos observables en `specs/`.

Restricciones que dan forma al diseño:

- La guía del proyecto exige configuración centralizada, cero valores de entorno en el código y
  una separación clara entre el borde HTTP y la lógica de negocio.
- **Un solo calendario compartido por todos los usuarios.** No hay aislamiento posible entre
  personas; es una propiedad del producto, no un defecto a corregir.
- **Sin envío de correo.** Ni verificación de dirección, ni recuperación autónoma de contraseña.
  Todo lo que normalmente delegaría en el correo tiene que resolverse por otra vía.
- El frontend y la API se despliegan por separado, en plataformas distintas.
- Entorno verificado: Node 22.18, pnpm 11.1, Docker 24.

## Goals / Non-Goals

**Goals:**

- Que la frontera de acceso quede cerrada y probada antes de que exista un chat capaz de modificar
  el calendario.
- Que el borde HTTP y la lógica de negocio no se mezclen, y que eso se compruebe de forma
  automática en lugar de por disciplina.
- Que cada capacidad viva en un módulo con una superficie propia, de modo que las fases siguientes
  añadan un módulo en lugar de reabrir los existentes.
- Que el despliegue no requiera pasos manuales más allá de suministrar configuración.

**Non-Goals:**

- Aislamiento entre usuarios. Comparten calendario por diseño.
- Autoservicio de recuperación de contraseña. Sin correo, pasa por el administrador.
- Independencia del ORM. Se elige Prisma y se asume que el código lo conoce; cambiarlo más adelante
  sería un trabajo real, no una sustitución tras una interfaz.
- Rendimiento y escalado horizontal. Con un grupo reducido, una instancia basta. Las decisiones no
  deben *impedir* escalar, pero no se optimiza para ello.
- Auditoría detallada de quién hizo qué en el calendario. Se anota como carencia conocida.
- Más de dos roles.

## Decisions

### Arquitectura por módulos, con controlador y servicio

```
src/
  config/          único acceso al entorno
  shared/          errores · cliente de Prisma · cripto · contratos del agente
  modules/
    users/         users.service.ts · users.types.ts
    auth/          auth.controller.ts · auth.service.ts · auth.routes.ts
                   auth.schemas.ts · auth.middleware.ts
    access/        access.controller.ts · access.service.ts · access.routes.ts
                   access.schemas.ts
    calendar/      calendar.client.ts · calendar.service.ts · calendar.types.ts
    health/        health.controller.ts · health.service.ts · health.routes.ts
  app.ts           composición de Express: cabeceras, CORS, rutas, errores
  main.ts          arranque, comprobaciones y cierre ordenado
```

El **controlador** traduce: valida la entrada, llama al servicio y da forma a la respuesta. El
**servicio** contiene la lógica y consulta la base de datos. No hay más capas.

Dos reglas de frontera, ambas comprobables de forma automática:

1. Un servicio no importa `express` ni recibe `req` o `res`.
2. Un controlador no importa `@prisma/client` ni consulta la base de datos.

Las dependencias entre módulos son explícitas y unidireccionales: `auth → users`,
`access → users`, `health → calendar`. Un módulo consume el **servicio** de otro, nunca su
controlador ni sus rutas.

*Por qué:* el proyecto tiene cinco capacidades bien delimitadas y un grupo reducido de usuarios.
Organizar por módulo pone junto todo lo que se toca a la vez —añadir una operación de
administración es abrir un directorio, no recorrer cuatro— y mantiene la única separación que
protege de verdad: que la lógica no dependa de la forma de la petición HTTP.

*Alternativa descartada:* cuatro capas con puertos e inversión de dependencias. Permitiría probar
la lógica contra dobles sin base de datos y sustituir Prisma sin tocar los casos de uso, pero
impone una interfaz y un mapeo por cada operación desde el primer día. Para este tamaño, el coste
de ceremonia supera al beneficio.

*Coste asumido:* la elección se paga en la Fase 2. El bucle del agente es la pieza con más lógica y
la más difícil de probar de extremo a extremo, y sin puertos habrá que falsear el modelo
sustituyendo un módulo en las pruebas, no inyectando un doble. Se acepta y se anota abajo.

### Prisma en el servicio, sin capa de repositorio

El servicio importa el cliente compartido de `shared/db` y consulta directamente. No hay
repositorios ni mapeo de modelos a entidades propias.

Lo único que se mantiene separado es **la forma pública**: cada módulo declara en su `*.types.ts`
lo que devuelve hacia fuera, y el servicio construye ese objeto explícitamente. Un modelo de Prisma
nunca se serializa tal cual en una respuesta.

*Por qué:* varias capacidades exigen que ciertas columnas no salgan nunca —el resumen de la
contraseña, el resumen del código de registro—, y devolver el modelo completo convierte cada
operación nueva en una ocasión de filtrarlas. La frontera que importa no es la del ORM: es la de la
respuesta.

*Alternativa descartada:* repositorio por módulo que traduce a tipos propios. Mantiene una costura
para las pruebas y para un cambio de ORM, a cambio de una capa de traducción mecánica por cada
consulta.

*Coste asumido:* los servicios quedan acoplados a Prisma. Cambiar de ORM significaría tocar cada
servicio, no una implementación aislada.

### Las pruebas de servicio corren contra Postgres

No hay dobles de persistencia porque no hay costura donde ponerlos. Los servicios se prueban contra
una base de datos de pruebas real, con su propia plantilla de entorno versionada, migraciones
aplicadas antes de la suite y limpieza entre casos.

El acceso al calendario es la excepción: no puede depender de la red ni de un calendario real, así
que `calendar.client.ts` queda como **única costura sustituible**, un módulo delgado que solo
construye el cliente de Google. Las pruebas lo reemplazan con `vi.mock`, y toda la traducción de
errores del proveedor —que es donde está la lógica— se ejercita contra ese falso.

Las pruebas de configuración y de cripto siguen siendo puras: no tocan base de datos ni red.

*Por qué:* con la lógica y las consultas en el mismo archivo, una prueba que falsee la base de
datos no probaría gran cosa. Contra Postgres se verifican de paso las restricciones de unicidad, el
consumo de un solo uso del código y las cascadas de borrado, que son parte de la corrección.

*Coste asumido:* `pnpm test` deja de correr en seco. Exige Postgres levantado en local y un
servicio de base de datos en integración continua, y la suite es más lenta que una de dobles.

*Alternativa descartada:* probar los servicios contra dobles inyectados. Es lo que habría permitido
la arquitectura de puertos; se descartó junto con ella.

### El código de registro sustituye al correo como prueba de autorización

Sin envío de correo, la dirección no demuestra nada: cualquiera podría reclamar una cuenta
autorizada si supiera la dirección. La prueba se traslada a un secreto que el administrador
entrega por un canal ajeno a la aplicación.

El código se genera aleatorio, se muestra **una sola vez** y se almacena solo como resumen. Emitir
uno nuevo invalida el anterior. Sirve para dos cosas —crear la cuenta y restablecer la contraseña—
porque el problema es el mismo: demostrar autorización sin correo.

*Por qué el mismo mecanismo para ambas:* dos mecanismos separados serían dos superficies de ataque
y dos flujos que mantener, resolviendo idéntico problema.

*Por qué solo resumen y no el valor:* quien lea la base de datos no debe poder reclamar cuentas
pendientes.

*Alternativa descartada:* que el administrador fije la contraseña inicial. Evita el código, pero
obliga a manejar contraseñas ajenas y a forzar su cambio en el primer acceso, que es más
mecanismo, no menos.

*Carencia asumida:* el canal de entrega queda fuera del sistema. Si el administrador envía el
código por un medio inseguro, el sistema no puede protegerlo.

### Respuestas indistinguibles en los caminos de fallo

Registro y acceso devuelven respuestas idénticas ante causas distintas: dirección no autorizada,
código incorrecto, cuenta inexistente, contraseña errónea.

*Por qué:* con registro abierto a internet, distinguirlas convierte el formulario en un oráculo
que revela qué direcciones están autorizadas o tienen cuenta. Sabiendo eso, un atacante concentra
el esfuerzo.

*Coste asumido:* peor diagnóstico para quien se equivoca de buena fe. Se compensa con mensajes
claros sobre qué hacer —«pide un código a tu administrador»— sin revelar el estado del sistema.

### Contraseñas con Argon2id

Derivación con sal única por cuenta y parámetros de coste desde configuración.

*Por qué Argon2id y no bcrypt:* resistencia a ataques con hardware especializado, y es la
recomendación actual para contraseñas nuevas. Al no haber sistema previo, no hay motivo para
elegir el algoritmo más antiguo.

*Por qué los parámetros en configuración:* el coste adecuado depende de la máquina donde corre.
Fijarlo en el código obligaría a desplegar para endurecerlo.

### Sesiones y códigos con resumen con clave, no con resumen simple

La cookie lleva un valor aleatorio de 256 bits. La base de datos guarda **solo su HMAC-SHA256**,
calculado con un secreto de servidor —`AUTH_TOKEN_PEPPER`, mínimo 32 caracteres, obligatorio en
configuración— que nunca sale del proceso. El mismo tratamiento reciben los códigos de registro.

*Por qué no guardar el valor:* quien consiga lectura del almacén no puede suplantar sesiones ni
reclamar cuentas pendientes.

*Por qué con clave y no un SHA-256 a secas:* un resumen sin clave se puede atacar sin conocer nada
más que el algoritmo. Con el secreto fuera de la base de datos, una filtración del almacén no basta
para probar candidatos. Es la diferencia entre una filtración molesta y una explotable.

*Por qué opaca y no autocontenida:* la revocación inmediata es un requisito explícito —retirar un
acceso debe expulsar al instante— y un token autocontenido no se revoca sin mantener igualmente
una lista en base de datos, que es justo el coste que se pretendía evitar.

*Coste asumido:* rotar el secreto invalida de golpe todas las sesiones y todos los códigos
pendientes. Es aceptable —obliga a volver a entrar, no pierde datos— pero debe quedar documentado,
porque quien rote la variable pensando que es inocua expulsará a todo el mundo.

*Refuerzo:* como todos comparten calendario, una sesión que sobreviva a la retirada de acceso es
una brecha, no una molestia.

### Cuenta de servicio para el calendario, no OAuth

La aplicación accede al calendario con una cuenta de servicio a la que se le comparte el
calendario con permiso de escritura. La credencial es una clave en configuración.

*Por qué:* elimina de raíz el problema más frágil del enfoque anterior. No hay `refresh_token` que
perder, ni consentimiento que renovar, ni cifrado de credenciales por persona, ni flujo OAuth que
construir y probar. Como el calendario es siempre el mismo y es propiedad de quien opera la
aplicación, la delegación por usuario no aporta nada.

*Alternativa descartada:* OAuth ejecutado una vez por el administrador. Permitiría que los eventos
figuren creados por su cuenta y que se pueda invitar asistentes, pero reintroduce todo el aparato
de tokens para un beneficio que este producto no necesita hoy.

*Limitaciones aceptadas, con consecuencias reales:*
- Los eventos aparecerán creados por la cuenta de servicio, no por una persona.
- No podrá invitar asistentes sin Google Workspace con delegación. Si más adelante se necesita que
  el asistente convoque gente, habrá que volver a OAuth.

*Mitigación de la primera:* cuando llegue el chat, conviene que las herramientas escriban en la
descripción del evento quién lo pidió. No forma parte de este cambio, pero se anota porque el
diseño de datos debe permitirlo.

### Los accesos son dato administrable, no configuración

La lista de correos autorizados vive en base de datos y se gestiona desde una pantalla. Solo los
administradores iniciales se declaran en configuración.

*Por qué:* autorizar a alguien no puede exigir un despliegue. Y sigue cumpliendo la regla de cero
valores quemados: nadie escribe correos en el código.

*Por qué los administradores iniciales sí en configuración:* es el problema del arranque en frío —
nadie puede autorizar al primero. Se resuelve en el único sitio disponible antes de que exista
base de datos poblada.

*Consecuencia deliberada:* un administrador sembrado no puede revocarse desde la pantalla. Evita
que la aplicación se quede sin ningún administrador por un clic.

### Cookie de sesión frente a despliegue separado

Con el frontend y la API en dominios distintos, la cookie es de terceros: exige `SameSite=None;
Secure` y queda expuesta al bloqueo de cookies de terceros de Safari y Chrome.

**Decisión:** `sameSite`, `secure` y `domain` son valores de configuración. En producción se
recomienda desplegar bajo subdominios hermanos de un mismo dominio propio (`app.ejemplo.com` y
`api.ejemplo.com`), lo que los convierte en *mismo sitio* y permite `SameSite=Lax` sin problema de
terceros. Los dominios por defecto de la plataforma quedan como camino de vista previa.

En desarrollo local no hay problema: puertos distintos sobre `localhost` se consideran el mismo
sitio.

*Por qué configuración y no una rama por entorno:* la guía del proyecto lo exige, y además permite
pasar de vista previa a dominio propio sin desplegar código.

### Contratos del agente declarados, no implementados

Se escriben en `shared/agent/` las interfaces `LlmPort`, `AgentTool` y `ToolPack` sin
implementación alguna.

```ts
interface AgentTool<I, O> {
  name: string;                 // "calendar.list_events"
  description: string;          // lo lee el modelo: es prompt, no documentación
  input: ZodSchema<I>;          // fuente de verdad, se traduce a esquema para el modelo
  effect: 'read' | 'write';     // gobierna si requiere confirmación humana
  execute(input: I, ctx: ToolContext): Promise<Result<O, ToolError>>;
}
```

`ToolContext` transporta quién pidió la operación —necesario para anotar autoría en los eventos y
para una futura auditoría— y el acceso al calendario ya resuelto.

*Por qué en `shared/` y no en un módulo:* los consumirán varios módulos de la Fase 2 y no
pertenecen a ninguna capacidad actual. Son contratos, no lógica: `shared/agent/` no importa nada
externo salvo `zod`.

*Por qué ahora:* fijar la forma es barato hoy y caro cuando existan seis herramientas. Añadir un
proveedor nuevo pasa a ser un módulo bajo `modules/` más una entrada en
`config.features.enabledToolPacks`.

*Riesgo anotado para la Fase 3:* Gemini no acepta JSON Schema completo, sino un subconjunto de
OpenAPI sin `$ref`. Los generadores habituales a partir de zod producen referencias en cuanto se
reutiliza un tipo. Hará falta un traductor propio o forzar la expansión en línea.

### Dos módulos de configuración, uno por aplicación

No hay un paquete de configuración compartido.

*Por qué:* un módulo compartido que lea entorno sería isomorfo y fallaría en el navegador. Además,
las variables del frontend se resuelven al construir y las de la API al arrancar: son mecanismos
distintos y unificarlos crea confusión.

La configuración del frontend se mantiene mínima —dirección base de la API y poco más— porque
cambiarla obliga a reconstruir.

## Risks / Trade-offs

**Los servicios quedan acoplados a Prisma** → Aceptado a cambio de quitar una capa entera. Cambiar
de ORM exigiría tocar cada servicio. Se acota manteniendo las consultas dentro del servicio de su
módulo: ningún controlador ni ningún módulo ajeno consulta la base de datos por su cuenta.

**`pnpm test` exige Postgres levantado** → Las pruebas de servicio corren contra una base de datos
real. Se mitiga con una base de pruebas separada de la de desarrollo, migraciones aplicadas
automáticamente antes de la suite, y un servicio de Postgres declarado en integración continua. Las
pruebas de configuración y de cripto siguen corriendo en seco.

**El bucle del agente de la Fase 2 será más difícil de probar** → Sin puertos, falsear el modelo
exige sustituir un módulo con `vi.mock` en lugar de inyectar un doble. Es exactamente lo que la
arquitectura de puertos evitaba. Se mitiga concentrando el acceso al proveedor en un módulo cliente
delgado —igual que `calendar.client.ts`— para que la costura exista aunque no sea una interfaz.

**Un código de registro filtrado permite reclamar una cuenta autorizada** → Caducidad corta, un
solo uso, invalidación al emitir uno nuevo, y almacenamiento solo como resumen con clave. El canal
de entrega queda fuera del alcance del sistema: es responsabilidad del administrador.

**Rotar `AUTH_TOKEN_PEPPER` expulsa a todo el mundo** → Consecuencia inevitable de un resumen con
clave. Se documenta en la plantilla de entorno y en el `README.md`, junto al hecho de que no
provoca pérdida de datos: basta con volver a entrar, y los códigos pendientes se reemiten.

**Cualquier persona autorizada puede borrar eventos de todos** → Consecuencia directa del producto,
no un defecto. Se acota por dos vías: el acceso es solo por invitación, y la Fase 3 exigirá
confirmación humana en las operaciones destructivas. Conviene decidir en esa fase si conviene
extenderla también a las modificaciones.

**Sin auditoría, no se sabrá quién pidió qué cambio en el calendario** → Carencia conocida. El
`ToolContext` ya transporta la identidad de quien pide, de modo que añadir el registro después no
exige rediseñar. No se implementa ahora para no ampliar el alcance.

**Bloqueo de cookies de terceros deja fuera a personas con Safari** → Documentar el despliegue bajo
subdominios hermanos como configuración recomendada; los atributos ya son configurables, así que
la corrección no requiere cambio de código.

**Los eventos aparecerán creados por la cuenta de servicio** → Aceptado. Se mitiga anotando la
autoría en la descripción del evento cuando lleguen las herramientas.

**No se podrá invitar asistentes a los eventos** → Aceptado para este alcance. Si el requisito
aparece, obliga a migrar a OAuth: cambia `calendar.client.ts` y la traducción de errores, no los
módulos que consumen `calendar.service.ts`.

**Un modelo de Prisma serializado tal cual filtraría resúmenes de contraseña o de código** → Cada
módulo declara la forma pública en su `*.types.ts` y el servicio la construye explícitamente. Una
prueba de extremo a extremo comprueba que ninguna respuesta contiene esos campos.

**Argon2id consume memoria por cada verificación** → Con parámetros configurables y un grupo
reducido de usuarios no es problema, pero conviene no elevarlos a ciegas en una instancia pequeña.

## Migration Plan

No hay migración: es la primera entrega. Puesta en marcha:

1. Crear el proyecto en Google Cloud, habilitar la API de Calendar y crear una cuenta de servicio
   con su clave.
2. Compartir el calendario con la dirección de correo de la cuenta de servicio, otorgándole
   permiso para realizar cambios en los eventos.
3. Aprovisionar Postgres y aplicar el esquema inicial.
4. Generar los secretos —incluido `AUTH_TOKEN_PEPPER`— y declarar el correo del primer
   administrador.
5. Desplegar la API; el arranque falla de forma explícita si falta configuración, y advierte —sin
   impedir el arranque— si el calendario no es accesible.
6. Desplegar el frontend apuntando a la API, y declarar su origen en los orígenes permitidos.
7. El primer administrador crea su cuenta y, desde su pantalla, autoriza al resto.

Reversión: retirar ambos despliegues. No hay datos de negocio que preservar.

## Open Questions

- Duración de la sesión y caducidad del código de registro. Se parte de valores razonables en
  configuración y se ajustan con el uso; cambiarlos no afecta a las especificaciones ni al
  desglose de tareas.
- Si conviene purgar sesiones y códigos caducados con una tarea programada o bajo demanda. Con
  este volumen es indiferente; la operación de purga se implementa igualmente y la forma de
  invocarla puede decidirse después.
