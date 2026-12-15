/**
 * set-tester-claim.mjs — Da o quita el permiso de prueba "tester" a una cuenta
 * de Firebase Auth. Con ese permiso, la cuenta puede entrar por /padmin y usar la
 * plataforma mientras producción muestra la ventana "Próximamente".
 *
 * Uso con tu sesión de Google (sin archivo de cuenta de servicio):
 *   gcloud auth application-default login
 *   gcloud auth application-default set-quota-project tunay-wasi
 *   node scripts/set-tester-claim.mjs correo@ejemplo.com --proyecto tunay-wasi
 *
 * Uso con un archivo de cuenta de servicio (guárdalo fuera del repo):
 *   GOOGLE_APPLICATION_CREDENTIALS=/ruta/cuenta-servicio.json node scripts/set-tester-claim.mjs correo@ejemplo.com
 *
 * Otras opciones:  --quitar  (quita el permiso)   --listar  (muestra quién lo tiene)
 *
 * - La cuenta tiene que haber entrado al menos una vez (por ejemplo, abriendo
 *   /padmin y tocando "Entrar con Google") para existir en Firebase Auth.
 * - Conserva los demás claims que la cuenta ya tenga.
 */
import { readFileSync } from 'node:fs';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const args = process.argv.slice(2);
const iProyecto = args.indexOf('--proyecto');
const proyectoArg = iProyecto >= 0 ? args[iProyecto + 1] : undefined;
const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

let projectId = proyectoArg;
let credential;
if (credPath) {
  const sa = JSON.parse(readFileSync(credPath, 'utf-8'));
  if (sa.type === 'service_account') {
    credential = cert(sa);
    projectId = projectId ?? sa.project_id;
  }
}
if (!credential) credential = applicationDefault();
if (!projectId) {
  console.error('Indica el proyecto con --proyecto (por ejemplo --proyecto tunay-wasi).');
  process.exit(1);
}

initializeApp({ credential, projectId });
const auth = getAuth();
console.log(`Proyecto: ${projectId}`);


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

const email = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--proyecto');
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
