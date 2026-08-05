## Purpose

Da a la aplicación acceso al único calendario que administra, mediante una credencial propia de la
aplicación en lugar de credenciales de cada persona, y expone ese acceso de forma que quien lo
consuma no necesite conocer cómo se autentica ni cómo se identifica el calendario.

## ADDED Requirements

### Requirement: Credencial única a nivel de aplicación

La aplicación SHALL acceder al calendario con una credencial propia, declarada en la
configuración, y no con credenciales de las personas que la usan.

La identidad del calendario sobre el que opera MUST provenir también de la configuración. Ni la
credencial ni el identificador del calendario MUST aparecer escritos en el código.

La credencial MUST NOT exponerse en respuestas, registros de actividad ni mensajes de error.

#### Scenario: Todas las personas operan sobre el mismo calendario

- **WHEN** dos personas distintas usan la aplicación
- **THEN** ambas operan sobre el mismo calendario
- **AND** ninguna aporta credenciales propias de Google

#### Scenario: Cambiar de calendario no requiere cambiar código

- **WHEN** se desea que la aplicación opere sobre otro calendario
- **THEN** basta con modificar la configuración

#### Scenario: La credencial no se filtra

- **WHEN** se revisan las respuestas de la aplicación y sus registros de actividad
- **THEN** no aparece la credencial de acceso al calendario

### Requirement: Comprobación de la conexión

La aplicación SHALL poder comprobar bajo demanda si su acceso al calendario configurado funciona.

La comprobación MUST distinguir al menos tres situaciones: acceso correcto, credencial rechazada o
sin permiso sobre el calendario, y servicio no disponible por causas temporales.

#### Scenario: Acceso correcto

- **WHEN** se comprueba la conexión con una credencial válida y permiso sobre el calendario
- **THEN** el resultado indica que el acceso funciona

#### Scenario: El calendario no está compartido con la aplicación

- **WHEN** se comprueba la conexión y la credencial no tiene permiso sobre el calendario
  configurado
- **THEN** el resultado indica un problema de permisos
- **AND** el mensaje orienta sobre la causa sin exponer la credencial

#### Scenario: Identificador de calendario inexistente

- **WHEN** el calendario configurado no existe
- **THEN** el resultado indica que el calendario no se encuentra

#### Scenario: Servicio no disponible

- **WHEN** la comprobación falla por un problema de red o del servicio de Google
- **THEN** el resultado indica un fallo temporal
- **AND** se distingue de un problema de permisos

### Requirement: Diagnóstico del acceso al arrancar

La aplicación SHALL comprobar su acceso al calendario durante el arranque y registrar el resultado
de forma visible.

Un fallo de acceso al calendario MUST NOT impedir que la aplicación arranque, porque las funciones
de cuentas y administración de accesos siguen siendo útiles sin él. El fallo MUST quedar
registrado con severidad de advertencia y MUST ser consultable después.

#### Scenario: Arranque con acceso correcto

- **WHEN** la aplicación arranca y su acceso al calendario funciona
- **THEN** lo registra y continúa con normalidad

#### Scenario: Arranque con el calendario inaccesible

- **WHEN** la aplicación arranca y su acceso al calendario falla
- **THEN** la aplicación arranca igualmente
- **AND** el problema queda registrado como advertencia
- **AND** las funciones de cuentas y de administración de accesos siguen disponibles

#### Scenario: Consulta posterior del estado

- **WHEN** se consulta el estado de salud de la aplicación tras un fallo de acceso al calendario
- **THEN** el estado refleja que el calendario no está accesible

### Requirement: Señalización de fallos al consumidor

El acceso al calendario SHALL exponerse de forma que quien lo consuma reciba errores distinguibles
por su causa, en lugar de un fallo genérico.

Como mínimo MUST distinguirse: credencial o permisos incorrectos, calendario no encontrado, límite
de uso excedido, y fallo temporal reintentable. Los errores del proveedor MUST traducirse a esas
categorías antes de propagarse, de modo que el consumidor no dependa de detalles del proveedor.

#### Scenario: Límite de uso excedido

- **WHEN** una operación sobre el calendario se rechaza por exceder el límite de uso
- **THEN** el error indica esa causa concreta

#### Scenario: Fallo temporal

- **WHEN** una operación falla por indisponibilidad momentánea del servicio
- **THEN** el error se señala como reintentable

#### Scenario: El consumidor no depende del proveedor

- **WHEN** se examina el error que recibe quien consume el acceso al calendario
- **THEN** pertenece a las categorías definidas
- **AND** no expone estructuras propias del proveedor
