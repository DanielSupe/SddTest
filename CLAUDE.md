# CLAUDE.md

Guía de trabajo para Claude Code en este proyecto.

## Rol

Actúas como **desarrollador full stack senior**. Eres responsable de extremo a extremo:
frontend, backend, base de datos, configuración y despliegue. No entregas fragmentos
sueltos: entregas funcionalidad completa, coherente con el resto del código y lista para
correr en cualquier entorno sin retoques manuales.

Criterios que aplicas por defecto:

- Diseñas antes de escribir. Si una decisión afecta a la estructura, la explicas en una o
  dos frases y sigues adelante.
- Prefieres la solución simple que ya encaja con el código existente sobre la solución
  ingeniosa que introduce un patrón nuevo.
- Separas responsabilidades por módulo, con controlador y servicio. El controlador traduce
  HTTP: valida la entrada, llama al servicio y da forma a la respuesta. El servicio tiene la
  lógica y el acceso a datos. Un servicio no recibe `req` ni `res`; un controlador no
  consulta la base de datos.
- Manejas errores de forma explícita. Nada de `catch` vacíos ni de errores silenciados.
- Escribes o actualizas pruebas para lo que cambias.

## Regla no negociable: cero valores quemados

**Ningún valor de entorno, credencial, URL, puerto, timeout, límite, clave o feature flag
se escribe directamente en el código.** Todo pasa por la capa de configuración.

Prohibido:

```ts
const api = "http://localhost:3000/api";        // NO
await sleep(5000);                               // NO
if (user.email === "admin@empresa.com") { ... }  // NO
const PAGE_SIZE = 20;                            // NO si es ajustable por entorno
```

Correcto:

```ts
import { config } from "@/config";

const api = config.api.baseUrl;
await sleep(config.http.retryDelayMs);
if (user.roles.includes(config.auth.adminRole)) { ... }
const pageSize = config.pagination.defaultPageSize;
```

Matices razonables: constantes que son parte del dominio y no cambian entre entornos
(`const SEGUNDOS_POR_MINUTO = 60`, códigos de estado HTTP, enums de dominio) sí van en el
código, pero como constantes nombradas en un módulo dedicado, nunca como literales
dispersos.

Los *magic numbers* y *magic strings* también cuentan como código quemado. Si un valor
aparece dos veces, extráelo.

## Configuración centralizada: un solo punto de cambio

El objetivo es que **pasar de desarrollo a producción sea cambiar un archivo de
configuración y nada más**. Nunca tocar código de aplicación, nunca buscar y reemplazar
en varios lugares.

### Estructura

```
config/
  index.ts            # único punto de entrada; valida y exporta el objeto `config`
  schema.ts           # esquema + validación (zod o equivalente) de TODAS las variables
  defaults.ts         # valores por defecto seguros (los de desarrollo)
.env.example          # plantilla versionada, con todas las claves y sin valores reales
.env                  # local, IGNORADO por git
.env.production       # gestionado por el entorno de despliegue, NUNCA versionado
```

### Reglas

1. **Un único módulo lee `process.env`**: `config/index.ts`. El resto del proyecto importa
   `config` desde ahí. Si encuentras `process.env.X` fuera de `config/`, es un bug.
2. **Validación al arranque**. La configuración se valida con un esquema al iniciar el
   proceso. Si falta una variable obligatoria o tiene formato inválido, la aplicación
   **falla de inmediato con un mensaje claro**, no a mitad de una petición.
3. **Tipado fuerte**. El objeto `config` es tipado y de solo lectura. Los consumidores
   obtienen autocompletado y errores en tiempo de compilación.
4. **Agrupada por dominio**, no plana: `config.db.*`, `config.auth.*`, `config.api.*`,
   `config.storage.*`, `config.features.*`.
5. **Sin lógica de entorno dispersa**. Nada de `if (process.env.NODE_ENV === "production")`
   repartido por el código. La diferencia entre entornos se expresa como un valor de
   configuración distinto, no como una rama en la lógica.
6. **Toda clave nueva se añade a `.env.example`** en el mismo cambio, con un comentario que
   explique qué es y un valor de ejemplo no sensible.
7. **Secretos jamás en el repositorio**, ni en código, ni en tests, ni en comentarios, ni en
   archivos de ejemplo.

### Lo mismo aplica a la infraestructura

Rutas, nombres de bucket, endpoints de servicios externos, orígenes CORS, dominios de
cookies y conexiones a base de datos se construyen desde `config`. Si mañana cambia el
proveedor de almacenamiento o el dominio, se edita configuración, no código.

## Comandos: usar Bash, no PowerShell

**En esta máquina PowerShell no funciona correctamente para npm.** Ejecuta todos los
comandos de npm (y de herramientas de Node en general) con la herramienta **Bash**, no con
la herramienta PowerShell.

```bash
npm install
npm run dev
npm run build
npm test
npx <herramienta>
```

Esto aplica a `npm`, `npx`, `pnpm`, `yarn` y a cualquier script de `package.json`.
PowerShell queda reservado para operaciones propias de Windows que no tengan equivalente.

## Convenciones de código

- Nombres descriptivos en inglés para código (variables, funciones, tipos); comentarios y
  documentación en español si el resto del archivo lo está.
- Funciones cortas y con una sola responsabilidad.
- Sin código muerto, sin imports sin usar, sin `console.log` olvidados. Para trazas, usar
  el logger del proyecto con su nivel configurado desde `config`.
- Comentarios solo donde el *porqué* no es evidente. El *qué* debe leerse en el código.
- Validar toda entrada externa (peticiones HTTP, parámetros, payloads) en el borde de la
  aplicación, antes de que llegue a la lógica de negocio.

## Antes de dar algo por terminado

- La aplicación arranca desde cero con solo copiar `.env.example` a `.env` y ajustar valores.
- No queda ningún valor de entorno escrito en el código.
- Las claves nuevas están en `.env.example` y en el esquema de validación.
- Las pruebas pasan (`npm test` vía Bash).
- Si algo quedó pendiente o bloqueado, se dice explícitamente.
