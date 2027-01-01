import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { queryClient } from '@/shared/queryClient';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const target = import.meta.env.VITE_APP_TARGET as string | undefined;

/** «Próximamente», igual que en producción. Fuera de producción se revisa en /proximamente. */
async function mostrarProximamente() {
  const { default: AppProximamente } = await import('./AppProximamente');
  createRoot(root!).render(
    <StrictMode>
      <HelmetProvider>
        <AppProximamente />
      </HelmetProvider>
    </StrictMode>,
  );
}

async function bootstrap() {
  const esProd = import.meta.env.VITE_FIREBASE_PROJECT_ID === 'tunay-wasi';
  if (!esProd && /^\/proximamente\/?$/.test(window.location.pathname)) return mostrarProximamente();

  if (import.meta.env.VITE_COMING_SOON === 'true') {
    // /padmin: acceso de prueba a la plataforma para cuentas con permiso "tester".
    // El resto del público sigue viendo la ventana "Próximamente".
    const padmin = await import('./padmin/PadminGate');
    if (padmin.sesionPadminActiva()) padmin.salirDePadmin();
    if (target === 'one' && (window.location.pathname.startsWith('/padmin') || padmin.sesionPadminActiva())) {
      const PadminGate = padmin.default;
      const { default: AppONE } = await import('./AppONE');
      createRoot(root!).render(
        <StrictMode>
          <HelmetProvider>
            <QueryClientProvider client={queryClient}>
              <PadminGate>
                <AppONE />
              </PadminGate>
            </QueryClientProvider>
          </HelmetProvider>
        </StrictMode>,
      );
      return;
    }

    return mostrarProximamente();
  }
  // Ya abierta al público, los enlaces a /padmin siguen sirviendo
  if (target === 'one' && window.location.pathname.startsWith('/padmin')) (await import('./padmin/PadminGate')).salirDePadmin();

  if (target === 'caficultores') {
    const { default: AppCaficultores } = await import('./AppCaficultores');
    createRoot(root!).render(
      <StrictMode>
        <HelmetProvider>
          <QueryClientProvider client={queryClient}>
            <AppCaficultores />
          </QueryClientProvider>
        </HelmetProvider>
      </StrictMode>,
    );
  } else if (target === 'mayoristas') {
    const { default: AppMayoristas } = await import('./AppMayoristas');
    createRoot(root!).render(
      <StrictMode>
        <HelmetProvider>
          <QueryClientProvider client={queryClient}>
            <AppMayoristas />
          </QueryClientProvider>
        </HelmetProvider>
      </StrictMode>,
    );
  } else if (target === 'one') {
    const { default: AppONE } = await import('./AppONE');
    createRoot(root!).render(
      <StrictMode>
        <HelmetProvider>
          <QueryClientProvider client={queryClient}>
            <AppONE />
          </QueryClientProvider>
        </HelmetProvider>
      </StrictMode>,
    );
  } else {
    const { default: AppClientes } = await import('./AppClientes');
    createRoot(root!).render(
      <StrictMode>
        <HelmetProvider>
          <QueryClientProvider client={queryClient}>
            <AppClientes />
          </QueryClientProvider>
        </HelmetProvider>
      </StrictMode>,
    );
  }
}

bootstrap();
