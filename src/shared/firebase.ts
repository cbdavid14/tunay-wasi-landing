import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, updateDoc } from 'firebase/firestore';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const dbName = import.meta.env.VITE_FIRESTORE_DATABASE
export const db = dbName ? getFirestore(app, dbName) : getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

// Solo para las pruebas e2e con emuladores (npm run e2e:kyc). En un build publicado DEV es false.
if (import.meta.env.DEV && import.meta.env.VITE_E2E_EMULATOR === 'true') {
  connectFirestoreEmulator(db, 'localhost', Number(import.meta.env.VITE_E2E_FIRESTORE_PORT || 8181))
  connectAuthEmulator(auth, `http://localhost:${import.meta.env.VITE_E2E_AUTH_PORT || 9099}`, { disableWarnings: true })
  type E2EWindow = Window & {
    __e2e_signInAnonymously?: () => Promise<string>
    __e2e_firestoreRead?: (col: string, id: string) => Promise<{ exists: boolean; data: unknown; error?: string }>
    __e2e_getCurrentUid?: () => string | null
    __e2e_firestorePatch?: (col: string, id: string, fields: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>
  }
  const w = window as E2EWindow
  // signInAnonymously helper: autentica el browser con un usuario anónimo del emulador
  w.__e2e_signInAnonymously = () => signInAnonymously(auth).then(c => c.user.uid)
  // getCurrentUid helper: devuelve el uid del usuario actualmente autenticado
  w.__e2e_getCurrentUid = () => auth.currentUser?.uid ?? null
  // Firestore read helper: usa el SDK (misma base de datos que la app)
  w.__e2e_firestoreRead = async (col: string, id: string) => {
    try {
      const snap = await getDoc(doc(db, col, id))
      return { exists: snap.exists(), data: snap.data() }
    } catch (e) {
      return { exists: false, data: null, error: String(e) }
    }
  }
  // Firestore patch helper: actualiza campos usando el SDK (con auth del browser, misma base de datos)
  w.__e2e_firestorePatch = async (col: string, id: string, fields: Record<string, unknown>) => {
    try {
      await updateDoc(doc(db, col, id), fields)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: String(e) }
    }
  }
}
