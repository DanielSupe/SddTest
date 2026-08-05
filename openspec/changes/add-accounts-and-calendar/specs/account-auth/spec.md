## Purpose

Gestiona las credenciales con las que una persona demuestra su identidad ante la aplicación:
creación de la cuenta canjeando un código entregado por un administrador, acceso con correo y
contraseña, y recuperación cuando la contraseña se olvida.

## ADDED Requirements

### Requirement: Creación de cuenta canjeando un código

Una persona SHALL poder crear su cuenta aportando una dirección de correo autorizada, el código de
registro correspondiente y una contraseña.

El código MUST consumirse de forma que no pueda reutilizarse. La creación MUST rechazarse si el
código es desconocido, ya fue canjeado, caducó, o no corresponde a la dirección aportada.

Un intento fallido MUST NOT revelar cuál de las condiciones falló, para no permitir averiguar qué
direcciones están autorizadas.

#### Scenario: Creación correcta

- **WHEN** una persona aporta una dirección autorizada, su código vigente y una contraseña válida
- **THEN** se crea su cuenta
- **AND** el código deja de ser utilizable
- **AND** queda autenticada

#### Scenario: Código ya canjeado

- **WHEN** se intenta crear una cuenta con un código que ya fue usado
- **THEN** la operación se rechaza
- **AND** no se crea ninguna cuenta

#### Scenario: Código caducado

- **WHEN** se intenta crear una cuenta con un código cuya vigencia expiró
- **THEN** la operación se rechaza

#### Scenario: Código que no corresponde a la dirección

- **WHEN** se aporta un código válido junto a una dirección distinta de aquella para la que se
  emitió
- **THEN** la operación se rechaza

#### Scenario: El rechazo no revela qué falló

- **WHEN** se intenta crear una cuenta con una dirección no autorizada y con una autorizada pero
  código incorrecto
- **THEN** ambos intentos producen respuestas indistinguibles

#### Scenario: La dirección ya tiene cuenta

- **WHEN** se intenta crear una cuenta con una dirección que ya la tiene
- **THEN** la operación se rechaza sin alterar la cuenta existente

### Requirement: Almacenamiento irreversible de la contraseña

Las contraseñas SHALL almacenarse mediante una función de derivación de claves diseñada para
resistir ataques por fuerza bruta, con sal única por cuenta y parámetros de coste tomados de la
configuración.

El sistema MUST NOT almacenar, registrar ni transmitir la contraseña en claro en ningún momento
posterior a su recepción. Una contraseña MUST NOT poder recuperarse: solo restablecerse.

#### Scenario: La contraseña no es legible en el almacén

- **WHEN** se consulta directamente el almacén de datos tras crear una cuenta
- **THEN** la contraseña no aparece en claro
- **AND** el valor almacenado no permite deducirla

#### Scenario: Dos cuentas con la misma contraseña

- **WHEN** dos personas eligen exactamente la misma contraseña
- **THEN** los valores almacenados son distintos

#### Scenario: La contraseña no aparece en los registros

- **WHEN** se revisan los registros de actividad de una creación de cuenta y de un acceso
- **THEN** no contienen ninguna contraseña

### Requirement: Requisitos mínimos de la contraseña

El sistema SHALL rechazar contraseñas que no alcancen la longitud mínima definida en la
configuración.

El motivo del rechazo MUST comunicarse de forma comprensible antes de crear la cuenta o de aplicar
el cambio.

#### Scenario: Contraseña demasiado corta

- **WHEN** se aporta una contraseña más corta que el mínimo configurado
- **THEN** la operación se rechaza indicando la longitud exigida
- **AND** no se crea ni se modifica ninguna cuenta

#### Scenario: Endurecer el mínimo no requiere cambiar código

- **WHEN** se decide exigir contraseñas más largas
- **THEN** basta con modificar el valor en la configuración

### Requirement: Acceso con correo y contraseña

Una persona SHALL poder acceder aportando su dirección de correo y su contraseña.

El acceso MUST rechazarse si la dirección no tiene cuenta, si la contraseña no coincide, o si su
acceso fue revocado. La respuesta MUST ser indistinguible entre esos casos, para no revelar qué
direcciones tienen cuenta.

El sistema MUST limitar los intentos fallidos consecutivos según la configuración, para dificultar
la adivinación por fuerza bruta.

#### Scenario: Acceso correcto

- **WHEN** una persona con cuenta activa aporta su dirección y su contraseña correcta
- **THEN** queda autenticada

#### Scenario: Contraseña incorrecta

- **WHEN** se aporta una contraseña que no coincide
- **THEN** el acceso se rechaza
- **AND** no se emite ninguna sesión

#### Scenario: Dirección sin cuenta

- **WHEN** se intenta acceder con una dirección que no tiene cuenta
- **THEN** la respuesta es indistinguible de la de una contraseña incorrecta

#### Scenario: Acceso revocado

- **WHEN** una persona cuyo acceso fue revocado intenta acceder con credenciales correctas
- **THEN** el acceso se rechaza

#### Scenario: Intentos fallidos repetidos

- **WHEN** se superan los intentos fallidos consecutivos permitidos para una dirección
- **THEN** los intentos siguientes se rechazan durante el periodo configurado
- **AND** el rechazo ocurre aunque la contraseña aportada sea correcta

### Requirement: Restablecimiento de la contraseña

Una persona que haya olvidado su contraseña SHALL poder establecer una nueva aportando su
dirección de correo, un código de registro vigente emitido por un administrador y la contraseña
nueva.

El restablecimiento MUST consumir el código. Al completarse, MUST cerrar todas las sesiones
activas de esa cuenta, de modo que quien conociera la contraseña anterior pierda el acceso.

No existe restablecimiento autónomo: sin un código emitido por un administrador, la contraseña MUST
NOT poder cambiarse sin conocer la actual.

#### Scenario: Restablecimiento correcto

- **WHEN** una persona aporta su dirección, un código vigente y una contraseña nueva válida
- **THEN** su contraseña queda sustituida
- **AND** el código deja de ser utilizable

#### Scenario: Las sesiones anteriores se cierran

- **WHEN** se completa un restablecimiento mientras existía una sesión abierta de esa cuenta
- **THEN** esa sesión deja de ser válida

#### Scenario: Sin código no hay restablecimiento

- **WHEN** se intenta restablecer una contraseña sin aportar un código vigente
- **THEN** la operación se rechaza

### Requirement: Cambio de contraseña por la propia persona

Una persona autenticada SHALL poder cambiar su contraseña aportando la actual y la nueva.

La operación MUST rechazarse si la contraseña actual no coincide. Al completarse, MUST mantener
activa la sesión desde la que se realizó el cambio y MUST cerrar las demás sesiones de esa cuenta.

#### Scenario: Cambio correcto

- **WHEN** una persona autenticada aporta su contraseña actual correcta y una nueva válida
- **THEN** la contraseña queda sustituida
- **AND** su sesión actual sigue siendo válida

#### Scenario: Contraseña actual incorrecta

- **WHEN** la contraseña actual aportada no coincide
- **THEN** la operación se rechaza
- **AND** la contraseña no se modifica

#### Scenario: Las demás sesiones se cierran

- **WHEN** una persona cambia su contraseña teniendo sesiones abiertas en otros navegadores
- **THEN** esas otras sesiones dejan de ser válidas
