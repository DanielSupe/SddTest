## Purpose

Mantiene la identidad de una persona entre peticiones tras haber accedido, de modo que no tenga
que volver a autenticarse en cada acción, y garantiza que retirar un acceso surta efecto de
inmediato en lugar de esperar a que la sesión caduque.

## ADDED Requirements

### Requirement: Emisión de la sesión

Tras un acceso o una creación de cuenta correctos, la aplicación SHALL emitir una sesión y
entregarla al navegador en una cookie inaccesible desde JavaScript.

El identificador de sesión MUST ser imprevisible y MUST almacenarse del lado del servidor de forma
que quien lea el almacén de datos no pueda reconstruir el valor entregado al navegador.

La sesión MUST tener una caducidad definida por configuración. Los atributos de seguridad de la
cookie —ámbito de dominio, restricción de envío entre sitios y exigencia de canal cifrado— MUST
provenir también de la configuración.

#### Scenario: Sesión entregada tras el acceso

- **WHEN** una persona accede correctamente
- **THEN** recibe una cookie de sesión inaccesible desde JavaScript
- **AND** la cookie lleva una caducidad

#### Scenario: El almacén no revela el valor de la cookie

- **WHEN** se consulta directamente el registro de sesiones en el almacén de datos
- **THEN** no aparece el valor que se entregó al navegador

#### Scenario: Dos sesiones distintas no colisionan

- **WHEN** la misma persona accede desde dos navegadores diferentes
- **THEN** cada uno recibe una sesión independiente
- **AND** ambas son válidas simultáneamente

### Requirement: Validación de la sesión en cada petición

Toda petición a un recurso protegido SHALL exigir una sesión válida. La aplicación MUST rechazar
con un estado de no autenticado las peticiones sin sesión, con una sesión desconocida, caducada o
previamente revocada.

Una sesión válida MUST resolverse a la persona y a su rol antes de que la petición alcance la
lógica de negocio.

#### Scenario: Petición sin sesión

- **WHEN** se solicita un recurso protegido sin cookie de sesión
- **THEN** la respuesta indica que no hay autenticación
- **AND** no se revela información sobre la existencia del recurso

#### Scenario: Sesión caducada

- **WHEN** se solicita un recurso protegido con una sesión cuya vigencia expiró
- **THEN** la respuesta indica que no hay autenticación

#### Scenario: Sesión revocada

- **WHEN** se solicita un recurso protegido con una sesión que fue cerrada previamente
- **THEN** la respuesta indica que no hay autenticación

#### Scenario: Sesión válida

- **WHEN** se solicita un recurso protegido con una sesión vigente
- **THEN** la petición se atiende en nombre de la persona propietaria de esa sesión
- **AND** su rol queda disponible para decidir permisos

#### Scenario: La sesión sobrevive al reinicio del servidor

- **WHEN** el servidor se reinicia y a continuación llega una petición con una sesión emitida
  antes del reinicio
- **THEN** la sesión sigue siendo válida

### Requirement: Revocación inmediata

La aplicación SHALL poder invalidar todas las sesiones de una persona de forma inmediata, sin
esperar a su caducidad natural.

La revocación inmediata MUST aplicarse cuando se retira el acceso de esa persona, cuando se
restablece su contraseña y cuando cambia su propia contraseña, en este último caso preservando la
sesión desde la que se realizó el cambio.

#### Scenario: Retirada de acceso con sesión abierta

- **WHEN** se retira el acceso de una persona que está usando la aplicación
- **THEN** su siguiente petición es rechazada por falta de autenticación

#### Scenario: Restablecimiento de contraseña

- **WHEN** se restablece la contraseña de una cuenta con sesiones abiertas
- **THEN** todas esas sesiones dejan de ser válidas

#### Scenario: Cambio de contraseña por la propia persona

- **WHEN** una persona cambia su contraseña desde una sesión activa
- **THEN** esa sesión sigue siendo válida
- **AND** el resto de sus sesiones deja de serlo

### Requirement: Consulta del usuario actual

La aplicación SHALL ofrecer un punto de consulta que devuelva los datos de perfil de la persona
autenticada y su rol.

La respuesta MUST NOT incluir ningún dato derivado de su contraseña, ningún código de registro ni
ninguna credencial de la aplicación.

#### Scenario: Persona autenticada

- **WHEN** se consulta el usuario actual con una sesión válida
- **THEN** se devuelve su perfil y su rol

#### Scenario: Sin sesión

- **WHEN** se consulta el usuario actual sin sesión válida
- **THEN** la respuesta indica que no hay autenticación

#### Scenario: La respuesta no filtra secretos

- **WHEN** se examina la respuesta de la consulta del usuario actual
- **THEN** no contiene datos derivados de la contraseña, códigos ni credenciales

### Requirement: Cierre de sesión

La aplicación SHALL permitir a la persona cerrar su sesión. El cierre MUST invalidar la sesión del
lado del servidor y MUST indicar al navegador que elimine la cookie.

Una sesión cerrada MUST NOT poder reutilizarse aunque se conserve el valor original de la cookie.
El cierre MUST NOT afectar a las demás sesiones de esa persona ni eliminar su cuenta.

#### Scenario: Cierre correcto

- **WHEN** una persona autenticada cierra su sesión
- **THEN** la cookie se elimina en el navegador
- **AND** las peticiones posteriores con ese valor son rechazadas

#### Scenario: Las demás sesiones continúan

- **WHEN** una persona con sesiones en dos navegadores cierra una de ellas
- **THEN** la otra sigue siendo válida

#### Scenario: La cuenta se conserva

- **WHEN** una persona cierra su sesión y vuelve a acceder
- **THEN** entra en la misma cuenta con su contraseña habitual

#### Scenario: Cierre sin sesión activa

- **WHEN** se solicita el cierre de sesión sin una sesión válida
- **THEN** la operación no produce un fallo del servidor

### Requirement: Protección frente a peticiones de origen cruzado

La aplicación SHALL aceptar peticiones con credenciales únicamente desde los orígenes declarados
en su configuración.

Las peticiones que modifican estado MUST verificarse adicionalmente contra el origen declarado por
el navegador, de modo que un sitio de terceros no pueda provocar acciones en nombre de una persona
autenticada aprovechando su cookie.

#### Scenario: Origen permitido

- **WHEN** llega una petición con credenciales desde un origen declarado en la configuración
- **THEN** la petición se atiende

#### Scenario: Origen no permitido

- **WHEN** llega una petición con credenciales desde un origen no declarado
- **THEN** el navegador no obtiene acceso a la respuesta

#### Scenario: Acción de escritura provocada desde un sitio ajeno

- **WHEN** un sitio de terceros provoca una petición de administración o de cambio de contraseña
  aprovechando la cookie del navegador
- **THEN** la aplicación rechaza la petición

#### Scenario: Cambiar los orígenes permitidos no requiere cambiar código

- **WHEN** el frontend se despliega en un dominio nuevo
- **THEN** basta con declarar ese origen en la configuración
