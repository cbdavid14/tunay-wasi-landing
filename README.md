# tunay-wasi-landing

La web de **TunayWasi ONE**, el marketplace que conecta caficultores peruanos con empresas (B2B) y consumidores (B2C).
Este repo también es **el dueño de los datos**: aquí están las reglas de Firestore, el seed y las Lambdas que usa la app Android (`../tunay-wasi-one-app`).

**¿Eres nuevo?** Empieza por la sección "🚀 Empieza aquí" de **https://docs.tunay-wasi.com**.

## Qué hay aquí

| Ruta | Qué es |
|---|---|
| `src/one/`, `src/AppONE.tsx` | **TunayWasi ONE** (target `one`): portal del caficultor, B2B, B2C y admin. Es lo único que se usa |
| `src/one/seed/` | Seed `one_*.json`, que también usa la app Android |
| `lambda/<nombre>/` | Lambdas AWS: `whatsapp-otp`, `culqi-pagar`, `avisos-pedido`, `kyc-validacion`, `sunat-ruc`, `facturacion-comprobante`… |
| `functions/` | Cloud Functions |
| `firestore.rules`, `firestore.indexes.json` | Reglas e índices (compartidos con Android) |
| `src/AppClientes.tsx`, `src/AppCaficultores.tsx`, `src/AppMayoristas.tsx`, `src/features/` | **Deprecado.** Landings de marketing Gen 1, ya no se usan. No trabajar aquí |

Stack: React 18, TypeScript, Vite 5, Zustand, TanStack Query, Zod, Firebase y Cloudinary (para imágenes; Firebase Storage no se usa).

## Primeros pasos

Requisitos: Node 18+ y Firebase CLI (`npm i -g firebase-tools`).

```bash
npm install
npm run dev:emu      # emuladores (demo-tunay) + Culqi falso + seed + vite → ONE en local
npm run dev:qa       # contra QA (alpaso-app)
```

Las cuentas de prueba vienen del seed. Si quieres correr la app Android contra los mismos datos, mira [LOCAL.md](https://github.com/dannyaz25/tunay-wasi-one-app/blob/main/LOCAL.md) en `tunay-wasi-one-app`.

## Comandos

```bash
npx tsc --noEmit     # type check
npm run build:all    # todas las apps → dist/<nombre>
npm run test:e2e     # Playwright (e2e/)
npm run seed:one     # recargar el seed en el emulador (seed:one:qa → QA, confirmar antes)
```

## Variables de entorno

Van en `.env.local` (y en `.env.qa`, `.env.production`). Las principales son:
`VITE_FIREBASE_*`, `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET`, `VITE_CULQI_PUBLIC_KEY`,
`VITE_LAMBDA_WA_URL`, `VITE_LAMBDA_AVISOS_URL`, `VITE_LAMBDA_CULQI_URL`, `VITE_LAMBDA_SUNAT_URL` y `VITE_APP_TARGET=one`.

## Más información

- `AGENTS.md` y `CLAUDE.md`: arquitectura del código, patrones y convenciones.
- `docs/design-tokens.md`: colores y fuentes.
- **https://docs.tunay-wasi.com**: negocio, arquitectura, integraciones y operaciones.
- `MODELO_NEGOCIO.md` es histórico. El modelo vigente está en docs.

> Un cambio en la forma de los datos de `src/one/` afecta a la app Android: avisa al equipo de la app.
