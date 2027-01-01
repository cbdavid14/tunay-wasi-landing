// Acceso de prueba a la plataforma mientras producción muestra "Próximamente".
//
// Solo se usa cuando el build tiene VITE_COMING_SOON=true. Quien entra por /padmin
// inicia sesión con Google y ve la plataforma completa (AppONE) si su cuenta tiene
// acceso de prueba. Hay dos formas de darlo:
//  - Desde la consola de Firebase: en Firestore, colección `padmin_testers`, un
//    documento cuyo ID es el correo en minúsculas (para quitarlo, borra el documento
//    o pon el campo `activo` en false).
//  - Con scripts/set-tester-claim.mjs (custom claim `tester: true`).
//
// Ojo: esto solo oculta la plataforma al público. Lo que protege los datos son
// las reglas de Firestore, que tienen que estar desplegadas antes de probar.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Helmet } from 'react-helmet-async';
import { onAuthStateChanged, signInWithPopup, signOut, GoogleAuthProvider, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/shared/firebase';

export const PADMIN_SESSION_KEY = 'tw_padmin';

type Estado =
  | { tipo: 'cargando' }
  | { tipo: 'sin-sesion' }
  | { tipo: 'sin-permiso'; email: string }
  | { tipo: 'permitido' };

async function tienePermisoTester(user: User): Promise<boolean> {
  // true = fuerza refrescar el token para leer un claim recién asignado
  const token = await user.getIdTokenResult(true);
  if (token.claims.tester === true) return true;
  const email = user.email?.toLowerCase();
  if (!email || !user.emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'padmin_testers', email));
    return snap.exists() && snap.data()?.activo !== false;
  } catch {
    return false; // sin documento o sin permiso de lectura
  }
}

function marcarSesion(valor: boolean) {
  try {
    if (valor) sessionStorage.setItem(PADMIN_SESSION_KEY, '1');
    else sessionStorage.removeItem(PADMIN_SESSION_KEY);
  } catch { /* sessionStorage no disponible */ }
}

export function sesionPadminActiva(): boolean {
  try {
    return sessionStorage.getItem(PADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

/** El aviso de WhatsApp abre /padmin?tab=whatsapp&chat=…: después de comprobar el permiso lleva a ese chat. */
export function salirDePadmin() {
  const { pathname, search } = window.location;
  if (pathname.startsWith('/padmin')) window.history.replaceState(null, '', search.includes('tab=') ? `/admin${search}` : '/');
}

export default function PadminGate({ children }: { children: ReactNode }) {
  // Si esta pestaña ya pasó la verificación, se deja entrar aunque luego cambie
  // de cuenta dentro de la plataforma (para probar como caficultor, cliente, etc.).
  const [estado, setEstado] = useState<Estado>(() =>
    sesionPadminActiva() ? { tipo: 'permitido' } : { tipo: 'cargando' },
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (estado.tipo === 'permitido') return;
    return onAuthStateChanged(auth, async (user) => {
      if (!user || user.isAnonymous) {
        setEstado({ tipo: 'sin-sesion' });
        return;
      }
      try {
        if (await tienePermisoTester(user)) {
          marcarSesion(true);
          salirDePadmin();
          setEstado({ tipo: 'permitido' });
        } else {
          setEstado({ tipo: 'sin-permiso', email: user.email ?? '' });
        }
      } catch {
        setEstado({ tipo: 'sin-permiso', email: user.email ?? '' });
      }
    });
  }, [estado.tipo]);

  const entrar = async () => {
    setError('');
    try {
      // signInWithPopup directo en el click para que el navegador no bloquee la ventana
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch {
      setError('No se pudo iniciar sesión. Intenta de nuevo.');
    }
  };

  const salir = async () => {
    marcarSesion(false);
    await signOut(auth);
  };

  const noindex = (
    <Helmet>
      <meta name="robots" content="noindex, nofollow" />
    </Helmet>
  );

  if (estado.tipo === 'permitido') {
    return (
      <>
        {noindex}
        {children}
      </>
    );
  }

  return (
    <div style={estilos.fondo}>
      {noindex}
      <div style={estilos.caja}>
        <h1 style={estilos.titulo}>Acceso de prueba</h1>
        {estado.tipo === 'cargando' && <p style={estilos.texto}>Verificando acceso…</p>}
        {estado.tipo === 'sin-sesion' && (
          <>
            <p style={estilos.texto}>Inicia sesión con una cuenta autorizada para probar la plataforma.</p>
            <button type="button" style={estilos.boton} onClick={entrar}>Entrar con Google</button>
          </>
        )}
        {estado.tipo === 'sin-permiso' && (
          <>
            <p style={estilos.texto}>
              La cuenta {estado.email || 'actual'} no tiene acceso de prueba.
            </p>
            <button type="button" style={estilos.boton} onClick={salir}>Usar otra cuenta</button>
          </>
        )}
        {error && <p style={{ ...estilos.texto, color: '#c96e4b' }}>{error}</p>}
      </div>
    </div>
  );
}

const estilos: Record<string, CSSProperties> = {
  fondo: {
    minHeight: '100dvh',
    background: '#1f3028',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2rem',
    fontFamily: 'Montserrat, sans-serif',
  },
  caja: { maxWidth: 360, textAlign: 'center' },
  titulo: { fontFamily: '"Cormorant Garamond", serif', color: '#f4ece1', fontSize: '2.2rem', margin: '0 0 1rem' },
  texto: { color: '#c4b297', lineHeight: 1.5, margin: '0 0 1.25rem' },
  boton: {
    background: '#c96e4b',
    color: '#f4ece1',
    border: 'none',
    borderRadius: 8,
    padding: '0.8rem 1.4rem',
    fontSize: '1rem',
    cursor: 'pointer',
  },
};
