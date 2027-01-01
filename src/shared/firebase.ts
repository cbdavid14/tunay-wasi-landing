import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, updateDoc } from 'firebase/firestore';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getStorage, connectStorageEmulator } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const app = initializeApp(firebaseConfig);
const dbName = import.meta.env.VITE_FIRESTORE_DATABASE
export const db = dbName ? getFirestore(app, dbName) : getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

// Solo para las pruebas e2e con emuladores (npm run e2e:kyc). En un build publicado DEV es false.
if (import.meta.env.DEV && import.meta.env.VITE_E2E_EMULATOR === 'true') {
  connectFirestoreEmulator(db, 'localhost', Number(import.meta.env.VITE_E2E_FIRESTORE_PORT || 8181))
  connectAuthEmulator(auth, `http://localhost:${import.meta.env.VITE_E2E_AUTH_PORT || 9099}`, { disableWarnings: true })
  // Storage solo si se pide puerto: así las pruebas de subidas (vouchers, constancias, KYC) no tocan el bucket real.
  if (import.meta.env.VITE_E2E_STORAGE_PORT) connectStorageEmulator(storage, 'localhost', Number(import.meta.env.VITE_E2E_STORAGE_PORT))
  type E2EWindow = Window & {
    __e2e_signInAnonymously?: () => Promise<string>
    __e2e_signInAnonymouslyREST?: (authPort?: number) => Promise<string>
    __e2e_firestoreRead?: (col: string, id: string) => Promise<{ exists: boolean; data: unknown; error?: string }>
    __e2e_getCurrentUid?: () => string | null
    __e2e_firestorePatch?: (col: string, id: string, fields: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>
  }
  const w = window as E2EWindow
  // signInAnonymously helper: autentica el browser con un usuario anónimo del emulador.
  // Usa el SDK nativo — si falla en macOS Tahoe, usar __e2e_signInAnonymouslyREST como alternativa.
  w.__e2e_signInAnonymously = () => signInAnonymously(auth).then(c => c.user.uid)
  // Variante REST: crea usuario anónimo via fetch al emulador Auth, luego persiste en IndexedDB.
  // Evita que el SDK de Firebase crashee el renderer en macOS Tahoe al llamar signInAnonymously.
  w.__e2e_signInAnonymouslyREST = async (authPort = 9099) => {
    const signUpUrl = `http://localhost:${authPort}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key`
    const res = await fetch(signUpUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true }),
    })
    if (!res.ok) throw new Error(`signInAnonymouslyREST signUp: ${res.status}`)
    const data = await res.json() as {
      localId: string; idToken: string; refreshToken: string; expiresIn: string
    }
    // Persistir el usuario en firebaseLocalStorageDb (IndexedDB) para que Firebase SDK lo recoja
    const apiKey = (window as Window & { VITE_FIREBASE_API_KEY?: string }).VITE_FIREBASE_API_KEY
      ?? 'AIzaSyAbjvdWnfxPcZ0-7wYrvnkljJr66otFvSQ'
    const idbKey = `firebase:authUser:${apiKey}:[DEFAULT]`
    // Parsear el payload del JWT (sin verificar firma — emulador no firma)
    let payload: Record<string, unknown> = {}
    try { payload = JSON.parse(atob(data.idToken.split('.')[1])) } catch { /* ignore */ }
    const userRecord = {
      uid: data.localId,
      isAnonymous: true,
      emailVerified: false,
      createdAt: String(Date.now()),
      lastLoginAt: String(Date.now()),
      providerData: [],
      stsTokenManager: {
        refreshToken: data.refreshToken,
        accessToken: data.idToken,
        expirationTime: Date.now() + Number(data.expiresIn) * 1000,
      },
      apiKey,
      appName: '[DEFAULT]',
      displayName: null,
      email: null,
      photoURL: null,
      phoneNumber: null,
      tenantId: null,
      ...payload,
    }
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('firebaseLocalStorageDb')
      req.onsuccess = (e) => {
        const idb = (e.target as IDBOpenDBRequest).result
        const tx = idb.transaction(['firebaseLocalStorage'], 'readwrite')
        const store = tx.objectStore('firebaseLocalStorage')
        store.put({ fbase_key: idbKey, value: userRecord })
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      }
      req.onerror = () => reject(req.error)
    })
    return data.localId
  }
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
