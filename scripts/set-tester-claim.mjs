/**
 * set-tester-claim.mjs — Da o quita el permiso de prueba "tester" a una cuenta
 * de Firebase Auth. Con ese permiso, la cuenta puede entrar por /padmin y usar la
 * plataforma mientras producción muestra la ventana "Próximamente".
 *
 * Uso:
 *   GOOGLE_APPLICATION_CREDENTIALS=/ruta/a/service-account-tunay-wasi.json \
 *     node scripts/set-tester-claim.mjs correo@ejemplo.com            # dar acceso
 *   GOOGLE_APPLICATION_CREDENTIALS=... node scripts/set-tester-claim.mjs correo@ejemplo.com --quitar
 *   GOOGLE_APPLICATION_CREDENTIALS=... node scripts/set-tester-claim.mjs --listar
 *
 * - La cuenta tiene que haber entrado al menos una vez (por ejemplo, abriendo
 *   /padmin y tocando "Entrar con Google") para existir en Firebase Auth.
 * - Usa la cuenta de servicio del proyecto que corresponda (tunay-wasi para producción).
 *   No guardes ese archivo dentro del repo.
 * - Conserva los demás claims que la cuenta ya tenga.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
if (!credPath) {
  console.error('Falta GOOGLE_APPLICATION_CREDENTIALS con la ruta a la cuenta de servicio.');
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(credPath, 'utf-8'));
initializeApp({ credential: cert(serviceAccount) });
const auth = getAuth();
console.log(`Proyecto: ${serviceAccount.project_id}`);

const args = process.argv.slice(2);

if (args.includes('--listar')) {
  let pageToken;
  let total = 0;
  do {
    const res = await auth.listUsers(1000, pageToken);
    for (const u of res.users) {
      if (u.customClaims?.tester === true) {
        console.log(`- ${u.email ?? u.uid}`);
        total++;
      }
    }
    pageToken = res.pageToken;
  } while (pageToken);
  console.log(`Cuentas con acceso de prueba: ${total}`);
  process.exit(0);
}

const email = args.find((a) => !a.startsWith('--'));
if (!email) {
  console.error('Indica el correo de la cuenta. Ej: node scripts/set-tester-claim.mjs correo@ejemplo.com');
  process.exit(1);
}
const quitar = args.includes('--quitar');

const user = await auth.getUserByEmail(email).catch(() => null);
if (!user) {
  console.error(`No existe una cuenta con ${email}. Que entre primero por /padmin con Google.`);
  process.exit(1);
}

const claims = { ...(user.customClaims ?? {}) };
if (quitar) delete claims.tester;
else claims.tester = true;

await auth.setCustomUserClaims(user.uid, claims);
console.log(quitar ? `Acceso de prueba quitado a ${email}.` : `Acceso de prueba dado a ${email}.`);
console.log('La persona tiene que recargar /padmin para que se aplique.');
