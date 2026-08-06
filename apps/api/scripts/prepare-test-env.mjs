/**
 * Crea `apps/api/.env.test` a partir de su plantilla, generando una credencial de cuenta de
 * servicio falsa.
 *
 * Existe por una razón concreta: la configuración valida que la credencial del calendario sea una
 * clave que `node:crypto` sepa cargar, así que las pruebas necesitan una de verdad. Generarla en
 * cada máquina evita meter material criptográfico en el repositorio, aunque fuera de juguete.
 *
 * Es idempotente: si `.env.test` ya existe, no lo toca. Quien quiera ajustar algo edita ese
 * archivo y el script deja de opinar.
 */
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const API_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const TEMPLATE = join(API_ROOT, '.env.test.example');
const TARGET = join(API_ROOT, '.env.test');

const CREDENTIAL_KEY = 'CALENDAR_SERVICE_ACCOUNT_KEY';
const FAKE_CLIENT_EMAIL = 'pruebas@ejemplo.iam.gserviceaccount.com';
const RSA_MODULUS_LENGTH = 2048;

if (existsSync(TARGET)) {
  console.log('.env.test ya existe: no se toca.');
  process.exit(0);
}

if (!existsSync(TEMPLATE)) {
  console.error(`No se encuentra la plantilla ${TEMPLATE}.`);
  process.exit(1);
}

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: RSA_MODULUS_LENGTH });

const credential = JSON.stringify({
  client_email: FAKE_CLIENT_EMAIL,
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
});

// En base64 para que quepa en una línea sin saltos ni comillas que confundan al analizador.
const encoded = Buffer.from(credential, 'utf8').toString('base64');

const content = readFileSync(TEMPLATE, 'utf8').replace(
  new RegExp(`^${CREDENTIAL_KEY}=.*$`, 'm'),
  `${CREDENTIAL_KEY}=${encoded}`,
);

if (!content.includes(`${CREDENTIAL_KEY}=${encoded}`)) {
  console.error(`La plantilla no declara ${CREDENTIAL_KEY}: no se puede preparar el entorno.`);
  process.exit(1);
}

writeFileSync(TARGET, content, 'utf8');
console.log('.env.test creado con una credencial de calendario generada para esta máquina.');
