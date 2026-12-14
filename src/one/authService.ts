// TunayWasi ONE — operaciones de autenticación
import {
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth'
import { auth } from '@/shared/firebase'
import { navigate } from '@/router'
import { crearUsuario, fetchUsuario } from './service'
import type { CreateUsuarioInput, RolONE } from './types'

const GOOGLE_PENDING_KEY = 'one_google_pending_registro'
const ADMIN_EMAILS = ['tunaywasi@gmail.com']

export async function loginConGoogle(): Promise<{ uid: string; esNuevo: boolean; nombre: string; email: string }> {
  const provider = new GoogleAuthProvider()
  const cred = await signInWithPopup(auth, provider)
  const uid = cred.user.uid
  const nombre = cred.user.displayName ?? ''
  const email = cred.user.email ?? ''

  // Verificar si ya tiene doc en one_usuarios y rol asignado
  try {
    const u = await fetchUsuario(uid)
    if (u.rol) {
      return { uid, esNuevo: false, nombre, email }
    }
  } catch {
    // Sin doc en one_usuarios aún
  }
  // Si es email admin, crear doc con rol admin automáticamente
  if (ADMIN_EMAILS.includes(email) || email.endsWith('@tunaywasi.pe')) {
    await crearUsuario(uid, { uid, rol: 'admin', nombre, email })
    return { uid, esNuevo: false, nombre, email }
  }
  // Primera vez o sin rol — guardar pending en sessionStorage AQUÍ, en la misma cadena sync
  // antes de que onAuthStateChanged dispare y desmonte el componente
  try {
    sessionStorage.setItem(GOOGLE_PENDING_KEY, JSON.stringify({ uid, nombre, email }))
  } catch { /* ok */ }
  return { uid, esNuevo: true, nombre, email }
}

export async function completarRegistroGoogle(
  uid: string,
  nombre: string,
  email: string,
  rol: RolONE
): Promise<void> {
  const input: CreateUsuarioInput = {
    uid,
    rol,
    nombre,
    email,
    ...(rol === 'buyer_b2b' ? {
      negocio: {
        nombreLocal: '',
        distritoLocal: '',
        etapa: 'planificando',
        pedidoIds: [],
      },
    } : {}),
    ...(rol === 'seller' ? {
      caficultor: {
        region: '',
        distrito: '',
        altitudMsnm: 0,
        historia: '',
        foto: '',
        activo: false,
      },
    } : {}),
  }
  await crearUsuario(uid, input)
}

// AUTH-05 fix: registrar(), registrarCaficultor() y reservarOBorrarCuenta() usan email/contraseña,
// flujo eliminado en iter.26. Funciones removidas. Solo quedan: loginConGoogle, completarRegistroGoogle,
// login (helper interno), logout, cerrarSesion, resetPassword, asegurarUsuarioONE.

export async function login(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email, password)
}

export async function logout(): Promise<void> {
  // Un alta con Google a medias no debe sobrevivir al cierre de sesión: si no, el siguiente
  // alta por email arranca en modo "Google" (email bloqueado).
  try { sessionStorage.removeItem(GOOGLE_PENDING_KEY) } catch { /* ok */ }
  await signOut(auth)
}

/**
 * BUG-REG-06: "Cerrar sesión" de cualquier rol. Cierra la sesión Auth, vuelve al inicio como guest
 * y limpia el estado de sesión (returnTo, alta en curso, pending de Google, embudo, analytics).
 * El carrito (localStorage) se conserva.
 * Se va a "/" y no a /login: AppONE recibe `user = null` un instante después de signOut(); con
 * /login y la sesión aún en memoria, AppONE rebotaba al portal y este guardaba un returnTo viejo.
 */
export async function cerrarSesion(): Promise<void> {
  await logout()
  navigate('/')
  try { sessionStorage.clear() } catch { /* ok */ }
  try { localStorage.removeItem('one_portal_badge') } catch { /* ok */ }
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email)
}

export async function asegurarUsuarioONE(
  uid: string,
  email: string,
  nombre: string
): Promise<void> {
  try {
    await fetchUsuario(uid)
  } catch {
    await crearUsuario(uid, {
      uid,
      rol: 'buyer_b2b',
      nombre: nombre || email,
      email,
      negocio: {
        nombreLocal: '',
        distritoLocal: '',
        etapa: 'planificando',
        pedidoIds: [],
      },
    })
  }
}
