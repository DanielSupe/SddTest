## Purpose

Determina quién puede usar la aplicación y con qué alcance. Como todas las personas comparten el
mismo calendario y no existe aislamiento entre ellas, esta capacidad es la única barrera que
protege el calendario: nadie entra sin haber sido autorizado explícitamente por un administrador.

## ADDED Requirements

### Requirement: Roles y sus permisos

El sistema SHALL reconocer exactamente dos roles: **administrador** y **miembro**.

Un administrador MUST poder gestionar las autorizaciones de acceso y MUST poder usar el resto de
la aplicación igual que un miembro. Un miembro MUST poder usar la aplicación pero MUST NOT poder
ejecutar ninguna operación de administración de accesos.

Toda operación de administración MUST verificarse en el servidor. Ocultar una opción en la
interfaz MUST NOT considerarse control de acceso.

#### Scenario: Un miembro intenta administrar accesos

- **WHEN** una persona con rol de miembro invoca directamente una operación de administración de
  accesos
- **THEN** la operación se rechaza por falta de permisos
- **AND** no se produce ningún cambio

#### Scenario: Un administrador usa la aplicación con normalidad

- **WHEN** una persona con rol de administrador usa las funciones ordinarias de la aplicación
- **THEN** dispone de las mismas capacidades que un miembro

#### Scenario: La interfaz refleja el rol

- **WHEN** una persona con rol de miembro accede a la aplicación
- **THEN** la pantalla de administración de accesos no se le ofrece

### Requirement: Siembra del primer administrador

La configuración SHALL declarar una o más direcciones de correo que poseen el rol de
administrador. Esas direcciones MUST considerarse autorizadas sin necesidad de que nadie las
autorice, para que exista un administrador inicial capaz de autorizar al resto.

Una dirección sembrada MUST recibir el rol de administrador al crearse su cuenta. Retirarla de la
configuración MUST degradarla a miembro sin eliminar su cuenta.

#### Scenario: Arranque sin ningún administrador declarado

- **WHEN** se inicia la aplicación sin ninguna dirección de administrador declarada
- **THEN** el arranque falla indicando que se requiere al menos un administrador

#### Scenario: El administrador inicial crea su cuenta

- **WHEN** una dirección declarada como administradora crea su cuenta
- **THEN** obtiene el rol de administrador
- **AND** no necesita ninguna autorización previa

#### Scenario: Una dirección se retira de la configuración

- **WHEN** se retira de la configuración una dirección declarada como administradora que ya tiene
  cuenta
- **THEN** en el siguiente arranque esa persona conserva su cuenta con rol de miembro

### Requirement: Autorización de un correo

Un administrador SHALL poder autorizar una dirección de correo para que pueda crear una cuenta.

Autorizar una dirección MUST generar un **código de registro de un solo uso**, imprevisible y con
caducidad, que se muestra al administrador para que lo entregue a la persona por un canal ajeno a
la aplicación. El código MUST mostrarse **una única vez**: el sistema MUST NOT permitir volver a
consultarlo después.

Autorizar una dirección que ya está autorizada MUST NOT crear una autorización duplicada.

#### Scenario: Autorización correcta

- **WHEN** un administrador autoriza una dirección de correo nueva
- **THEN** la dirección queda registrada como autorizada
- **AND** se muestra al administrador un código de registro de un solo uso

#### Scenario: El código no se puede volver a consultar

- **WHEN** el administrador vuelve a abrir la pantalla de administración tras autorizar una
  dirección
- **THEN** el código anterior no vuelve a mostrarse
- **AND** la única vía para obtener uno nuevo es emitir un código nuevo

#### Scenario: Autorización duplicada

- **WHEN** un administrador autoriza una dirección que ya estaba autorizada
- **THEN** el sistema informa de que ya lo estaba
- **AND** no se crea una autorización duplicada

#### Scenario: Dirección con formato inválido

- **WHEN** un administrador intenta autorizar un texto que no es una dirección de correo válida
- **THEN** la operación se rechaza indicando el motivo

### Requirement: Emisión de un código de registro nuevo

Un administrador SHALL poder emitir un código de registro nuevo para una dirección ya autorizada,
tanto si la persona nunca llegó a registrarse como si necesita recuperar el acceso.

Emitir un código nuevo MUST invalidar cualquier código anterior vigente de esa dirección, de modo
que solo exista uno utilizable en cada momento.

#### Scenario: Reemisión antes del registro

- **WHEN** un administrador emite un código nuevo para una dirección que aún no tiene cuenta
- **THEN** se muestra el código nuevo
- **AND** el código anterior deja de ser válido

#### Scenario: Reemisión para recuperar el acceso

- **WHEN** un administrador emite un código nuevo para una dirección que ya tiene cuenta
- **THEN** se muestra el código nuevo
- **AND** ese código habilita el restablecimiento de la contraseña de esa cuenta

#### Scenario: Solo un código vigente por dirección

- **WHEN** se emiten dos códigos consecutivos para la misma dirección
- **THEN** únicamente el último es utilizable

### Requirement: Revocación de un acceso

Un administrador SHALL poder revocar el acceso de una dirección.

La revocación MUST invalidar cualquier código de registro pendiente de esa dirección, MUST impedir
que se cree una cuenta con ella, y —si ya existe cuenta— MUST cerrar de inmediato todas sus
sesiones activas, sin esperar a que caduquen.

Un administrador MUST NOT poder revocar su propio acceso ni el de una dirección sembrada desde
configuración.

#### Scenario: Revocación de una persona con sesión abierta

- **WHEN** un administrador revoca el acceso de una persona que está usando la aplicación
- **THEN** sus sesiones dejan de ser válidas de inmediato
- **AND** su siguiente petición es rechazada por falta de autenticación

#### Scenario: Revocación antes del registro

- **WHEN** un administrador revoca una dirección autorizada que aún no creó cuenta
- **THEN** el código pendiente deja de ser válido
- **AND** ya no puede crearse una cuenta con esa dirección

#### Scenario: Un administrador intenta revocarse a sí mismo

- **WHEN** un administrador intenta revocar su propio acceso
- **THEN** la operación se rechaza
- **AND** su acceso permanece intacto

#### Scenario: Intento de revocar a un administrador sembrado

- **WHEN** un administrador intenta revocar una dirección declarada como administradora en la
  configuración
- **THEN** la operación se rechaza indicando que esa dirección se gestiona desde la configuración

### Requirement: Consulta de los accesos concedidos

Un administrador SHALL poder consultar la relación de direcciones autorizadas, viendo para cada
una si ya tiene cuenta creada, su rol y si tiene un código de registro pendiente.

La consulta MUST NOT revelar el valor de ningún código ni ningún dato derivado de una contraseña.

#### Scenario: Consulta de la relación

- **WHEN** un administrador consulta los accesos concedidos
- **THEN** obtiene cada dirección autorizada con su estado de registro y su rol

#### Scenario: La consulta no filtra secretos

- **WHEN** se examina el resultado de la consulta
- **THEN** no contiene ningún código de registro ni ningún dato derivado de una contraseña

#### Scenario: Un miembro intenta consultar

- **WHEN** una persona con rol de miembro intenta consultar los accesos concedidos
- **THEN** la operación se rechaza por falta de permisos
