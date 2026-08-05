## Context

Repositorio vacío: no hay código previo ni convenciones establecidas por uso. Todas las decisiones
estructurales se toman aquí y condicionan las fases siguientes (chat con Gemini, y herramientas de
calendario).

Motivación en `proposal.md` — Why. Requisitos observables en `specs/`.

Restricciones que dan forma al diseño:

- La guía del proyecto exige configuración centralizada, cero valores de entorno en el código y
  separación estricta entre presentación, lógica de negocio y acceso a datos.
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
- Que la frontera entre lógica de negocio e infraestructura sea verificable de forma automática,
  no por disciplina.
- Que las costuras que consumirán el chat y las herramientas queden definidas ahora, para que las
  fases siguientes añadan implementaciones en lugar de reescribir.
- Que el despliegue no requiera pasos manuales más allá de suministrar configuración.

**Non-Goals:**

- Aislamiento entre usuarios. Comparten calendario por diseño.
- Autoservicio de recuperación de contraseña. Sin correo, pasa por el administrador.
- Rendimiento y escalado horizontal. Con un grupo reducido, una instancia basta. Las decisiones no
  deben *impedir* escalar, pero no se optimiza para ello.
- Auditoría detallada de quién hizo qué en el calendario. Se anota como carencia conocida.
- Más de dos roles.

## Decisions

### Arquitectura en cuatro capas con inversión de dependencias

```
interfaces/http   Express · rutas · middleware · validación de entrada · error → HTTP
       ↓
application       casos de uso · orquestación        (Fase 2: bucle del agente)
       ↓
domain            entidades · PUERTOS · errores       ← cero dependencias externas
       ↑
infrastructure    Prisma · Google · hashing · registro de actividad
```

El dominio declara interfaces (puertos); la infraestructura las implementa. Un único
`composition-root.ts` construye las implementaciones concretas y las inyecta.

*Por qué:* el criterio real es que un caso de uso pueda ejecutarse en una prueba unitaria contra
dobles, sin red ni base de datos. Eso es lo que permitirá probar el bucle del agente de la Fase 2,
la pieza con más lógica y más difícil de probar de extremo a extremo.

*Alternativa descartada:* estructura por funcionalidad con servicios que hablan directamente con
Prisma y con Google. Menos ceremonia al principio, pero el bucle del agente acabaría inseparable
de las llamadas de red y sin pruebas viables.

*Cumplimiento verificable:* dos búsquedas ejecutables en integración continua — ninguna lectura de
entorno fuera del módulo de configuración, y ninguna importación de `express`, `@prisma/client` o
las bibliotecas de Google dentro de `domain/` ni `application/`.

### El código de registro sustituye al correo como prueba de autorización

Sin envío de correo, la dirección no demuestra nada: cualquiera podría reclamar una cuenta
autorizada si supiera la dirección. La prueba se traslada a un secreto que el administrador
entrega por un canal ajeno a la aplicación.

El código se genera aleatorio, se muestra **una sola vez** y se almacena solo como resumen
criptográfico. Emitir uno nuevo invalida el anterior. Sirve para dos cosas —crear la cuenta y
restablecer la contraseña— porque el problema es el mismo: demostrar autorización sin correo.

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

### Sesión opaca en base de datos, no token autocontenido

La cookie lleva un valor aleatorio de 256 bits. La base de datos guarda **solo su resumen
SHA-256**.

*Por qué el resumen:* quien consiga lectura del almacén no puede suplantar sesiones.

*Por qué opaca y no autocontenida:* la revocación inmediata es un requisito explícito —retirar un
acceso debe expulsar al instante— y un token autocontenido no se revoca sin mantener igualmente
una lista en base de datos, que es justo el coste que se pretendía evitar.

*Refuerzo:* como todos comparten calendario, una sesión que sobreviva a la retirada de acceso es
una brecha, no una molestia.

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

### Prisma con mapeo explícito a entidades de dominio

Los repositorios traducen los modelos de Prisma a entidades de dominio. Los tipos generados no
cruzan hacia `application/` ni `domain/`.

*Por qué:* Prisma se eligió por su experiencia de desarrollo y su esquema declarativo, pero sus
tipos se filtran con facilidad y arrastran el ORM hasta la lógica de negocio. El mapeo explícito
es trabajo mecánico y barato que mantiene la frontera.

*Coste asumido:* añade un paso de generación al construir la imagen y un motor binario a su
tamaño. El `Dockerfile` multi-etapa lo absorbe.

### Contratos del agente declarados, no implementados

Se escriben en `domain/ports/agent/` las interfaces `LlmPort`, `AgentTool` y `ToolPack` sin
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

*Por qué ahora:* fijar la forma es barato hoy y caro cuando existan seis herramientas. Añadir un
proveedor nuevo pasa a ser un directorio bajo `infrastructure/tools/` más una entrada en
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

**Un código de registro filtrado permite reclamar una cuenta autorizada** → Caducidad corta, un
solo uso, invalidación al emitir uno nuevo, y almacenamiento solo como resumen. El canal de
entrega queda fuera del alcance del sistema: es responsabilidad del administrador.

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
aparece, obliga a migrar a OAuth: cambia la implementación del acceso al calendario, no sus
consumidores, porque queda tras un puerto.

**Prisma tiende a filtrarse hacia el dominio** → La comprobación automática de importaciones lo
detecta en integración continua, no en revisión manual.

**Argon2id consume memoria por cada verificación** → Con parámetros configurables y un grupo
reducido de usuarios no es problema, pero conviene no elevarlos a ciegas en una instancia pequeña.

## Migration Plan

No hay migración: es la primera entrega. Puesta en marcha:

1. Crear el proyecto en Google Cloud, habilitar la API de Calendar y crear una cuenta de servicio
   con su clave.
2. Compartir el calendario con la dirección de correo de la cuenta de servicio, otorgándole
   permiso para realizar cambios en los eventos.
3. Aprovisionar Postgres y aplicar el esquema inicial.
4. Generar los secretos y declarar el correo del primer administrador.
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
