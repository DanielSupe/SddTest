## Purpose

Define cómo cada aplicación obtiene sus valores de entorno, de modo que desplegar en un entorno
distinto sea únicamente cuestión de suministrar configuración, y que una configuración incompleta
o inválida se detecte al arrancar y no a mitad de una petición de un usuario.

## ADDED Requirements

### Requirement: Validación de la configuración al arrancar

Cada aplicación SHALL validar la totalidad de su configuración durante el arranque, antes de
aceptar tráfico. Si algún valor obligatorio falta o no cumple su formato esperado, la aplicación
MUST terminar inmediatamente con un código de salida distinto de cero.

El mensaje de error MUST enumerar **todos** los valores inválidos o ausentes en un solo informe,
indicando para cada uno el nombre de la variable y el motivo del rechazo. El mensaje MUST NOT
incluir el contenido de ningún valor secreto.

#### Scenario: Falta una variable obligatoria

- **WHEN** se inicia la aplicación sin definir una variable de entorno obligatoria
- **THEN** el proceso termina con código distinto de cero
- **AND** la salida de error nombra esa variable y explica que es obligatoria
- **AND** el servidor nunca llega a escuchar peticiones

#### Scenario: Varias variables inválidas a la vez

- **WHEN** se inicia la aplicación con tres variables obligatorias ausentes o mal formadas
- **THEN** el informe de error menciona las tres en una sola ejecución
- **AND** no es necesario reintentar el arranque para descubrirlas una por una

#### Scenario: Un valor tiene formato incorrecto

- **WHEN** una variable que representa un número entero recibe un texto no numérico
- **THEN** el arranque falla indicando el tipo esperado para esa variable

#### Scenario: Un secreto inválido no se filtra en el error

- **WHEN** el arranque falla porque una clave secreta no cumple la longitud requerida
- **THEN** el mensaje de error indica el nombre de la variable y el requisito incumplido
- **AND** el mensaje no contiene el valor suministrado

#### Scenario: La credencial del calendario está mal formada

- **WHEN** la credencial de la cuenta de servicio no puede interpretarse como una clave válida
- **THEN** el arranque falla indicando que la credencial es ilegible
- **AND** el mensaje no reproduce su contenido

#### Scenario: Configuración completa y válida

- **WHEN** se inicia la aplicación con todas las variables presentes y bien formadas
- **THEN** el arranque continúa y la aplicación queda disponible

### Requirement: Punto único de acceso al entorno

Cada aplicación SHALL exponer su configuración a través de un único módulo dedicado. El resto del
código MUST obtener cualquier valor de entorno desde ese módulo y MUST NOT leer variables de
entorno directamente.

El objeto de configuración expuesto MUST ser de solo lectura y MUST estar agrupado por dominio
funcional en lugar de ser una lista plana de claves.

#### Scenario: Ningún acceso disperso al entorno

- **WHEN** se inspecciona el código fuente de una aplicación excluyendo su módulo de configuración
- **THEN** no aparece ninguna lectura directa de variables de entorno

#### Scenario: La configuración no se puede alterar en caliente

- **WHEN** cualquier parte del código intenta modificar un valor del objeto de configuración
- **THEN** la modificación es rechazada

### Requirement: Ausencia de valores de entorno escritos en el código

Ningún valor que dependa del entorno de ejecución —URLs, credenciales, puertos, tiempos de espera,
límites, orígenes permitidos, dominios de cookie, identificadores de calendario o interruptores de
funcionalidad— SHALL aparecer escrito directamente en el código de la aplicación. Todos MUST
provenir de la capa de configuración.

Las diferencias entre entornos MUST expresarse como valores de configuración distintos y MUST NOT
expresarse como ramas condicionales sobre el nombre del entorno repartidas por el código.

#### Scenario: Cambiar de entorno sin tocar código

- **WHEN** se despliega la aplicación en un entorno nuevo con dominio, base de datos, calendario y
  credenciales distintos
- **THEN** basta con suministrar valores de configuración diferentes
- **AND** no se modifica ningún archivo de código de la aplicación

#### Scenario: Comportamiento dependiente del entorno

- **WHEN** el comportamiento debe diferir entre desarrollo y producción, como los atributos de
  seguridad de la cookie de sesión
- **THEN** esa diferencia se obtiene de un valor de configuración
- **AND** el código no consulta el nombre del entorno para decidir

### Requirement: Plantilla de entorno completa y sin secretos

Cada aplicación SHALL mantener una plantilla de variables de entorno versionada que contenga
**todas** las claves que la aplicación reconoce, cada una acompañada de un comentario que explique
su propósito y de un valor de ejemplo no sensible.

La plantilla MUST NOT contener credenciales reales. Toda clave nueva MUST añadirse a la plantilla
en el mismo cambio que la introduce.

#### Scenario: Puesta en marcha desde cero

- **WHEN** una persona clona el repositorio, copia cada plantilla a su archivo de entorno local y
  rellena únicamente los secretos indicados
- **THEN** la aplicación arranca correctamente sin necesitar ningún ajuste adicional en el código

#### Scenario: La plantilla cubre el esquema completo

- **WHEN** se comparan las claves de la plantilla con las que la validación declara
- **THEN** ambas coinciden y ninguna clave reconocida queda sin documentar

#### Scenario: Secretos fuera del repositorio

- **WHEN** se revisa el contenido versionado del repositorio
- **THEN** no aparece ninguna credencial real, ni en código, ni en pruebas, ni en plantillas de
  ejemplo
- **AND** los archivos de entorno locales están excluidos del control de versiones
