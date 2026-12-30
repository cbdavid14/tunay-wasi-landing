# AGENTS.md

AI agent instructions for this repository. Read before writing any code.

## Running the project

```bash
npm install
npm run dev        # dev server → http://localhost:5173
npx tsc --noEmit   # type check (no test suite)
npm run build      # production build (B2C default)
VITE_APP_TARGET=caficultores npm run build  # B2B caficultores landing build
VITE_APP_TARGET=mayoristas npm run build    # B2B mayoristas landing build
VITE_APP_TARGET=one npm run build           # TunayWasi ONE marketplace build
```

No `file://` protocol. No Babel standalone. No CDN scripts. This is a standard Vite + React + TypeScript project.

## Two generations of code — read this before touching anything

This repo contains **two products at different stages**, not accidental duplication. Confirmed via `git log`:

- **Gen 1 — Marketing landings** (`clientes`, `caficultores`, `mayoristas` targets): born May 2026 as lead-capture/waitlist pages. **Frozen since 2026-05-14** — no `feat` commits since, only cosmetic/style hotfixes (e.g. `b90ebd3`). Do not plan large refactors here unless explicitly asked; treat as low-churn, SEO/ads landing pages.
- **Gen 2 — TunayWasi ONE** (`one` target, root `src/AppONE.tsx`, code in `src/one/`): scaffolded 2026-09-15 (`4aafd4a feat(one): scaffold...`) and under **active daily development** ever since (auth, checkout, admin, KYC, portal caficultor, muestras...). **This is where almost all new feature work happens today**, including the caficultor portal (`/inicio`, `/mis-lotes`, `/mis-pedidos`, `/mis-ofertas`, `/mis-muestras`, `/mi-finca`, `/mi-cuenta`, `/mi-configuracion`).

**Default assumption**: if a task doesn't specify which app, and it's about marketplace/transactional features (products, orders, caficultor portal, checkout, KYC), it's Gen 2 → work in `src/one/` and `src/AppONE.tsx`. If it's about landing copy/acquisition for a specific audience, it's Gen 1.

## Multi-app architecture

`src/main.tsx` reads `import.meta.env.VITE_APP_TARGET` at build time and dynamically imports the correct root component. Rollup tree-shakes the unused app.

| Target | Root | Purpose | Generation |
|--------|------|---------|------------|
| unset / `clientes` | `src/AppClientes.tsx` | B2C consumer e-commerce landing | Gen 1 (frozen) |
| `caficultores` | `src/AppCaficultores.tsx` | B2B producer waitlist / acquisition | Gen 1 (frozen) |
| `mayoristas` | `src/AppMayoristas.tsx` | B2B supply/mayoristas landing | Gen 1 (frozen) |
| `one` | `src/AppONE.tsx` | Full marketplace: catalog, auth, checkout, admin, caficultor portal (KYC) | Gen 2 (active) |

**When adding to B2C landing**: work inside `src/AppClientes.tsx` and its imports.  
**When adding to B2B landing**: work inside `src/features/caficultores/` and `src/AppCaficultores.tsx`.  
**When adding to TunayWasi ONE / caficultor portal**: work inside `src/one/` and `src/AppONE.tsx` — see "TunayWasi ONE" section below.  
**Shared code** (design tokens, Hummingbird, money utils): `src/components/` and `src/shared/`.

## TunayWasi ONE (the active marketplace)

- **No routing library.** `src/router.ts` only exposes `navigate(to)` (History API `pushState` + `popstate` event). All route matching happens inside the big `if/else` switch in `src/AppONE.tsx` (~line 1000+) reading `window.location.pathname` into a `ruta` variable.
- **Caficultor portal pages** live in `src/one/pages/caficultor/`, one file per route:

  | Route | File |
  |-------|------|
  | `/inicio` | `CafInicio.tsx` |
  | `/mis-lotes` (+ `/nuevo`, `/editar`) | `CafMisLotes.tsx` + `CafAgregarLote.tsx` |
  | `/mis-pedidos` | `CafMisPedidos.tsx` |
  | `/mis-ofertas` | `CafMisOfertas.tsx` |
  | `/mis-muestras` | `CafMisMuestras.tsx` (currently a thin stub, ~46 lines — verify before assuming full CRUD) |
  | `/mi-finca` | `CafMiFinca.tsx` |
  | `/mi-cuenta` | `CafMiCuenta.tsx` |
  | `/mi-configuracion` | `CafMiConfiguracion.tsx` |

  `src/one/components/PortalCaficultor.tsx` is the inner container that picks which `Caf*.tsx` to render based on a `tab` prop derived from the route (see `AppONE.tsx` around the `tabPorRuta` map).
- **Lote status model**: `ProductoONE.status` has 3 real values — `activo` (🟢 Publicado), `pausado` (⚫ Borrador), `agotado` (🔵 Vendido). ⚠️ The UI in `CafMisLotes.tsx` exposes an `en_revision` filter tab that **has no backing status** (`if (filtro === 'en_revision') return false // no hay estado intermedio en el tipo actual`) — this is a known UI/model gap, not a bug to silently "fix" without confirming the intended lote lifecycle (borrador → en_revision → publicado → vendido/agotado).
- **E2E tests** for this portal live in `e2e/24-portal-caficultor.spec.ts` and `e2e/34-portal-caficultor-crear-lote.spec.ts`, using shared helpers in `e2e/helpers.ts` (`loginEmail`, `irA`, `esperarCarga`, `USERS`).

## File structure

```
src/
├── one/                 TunayWasi ONE (Gen 2, active marketplace)
│   ├── pages/
│   │   ├── caficultor/  CafInicio, CafMisLotes, CafAgregarLote, CafMisPedidos,
│   │   │                CafMisOfertas, CafMisMuestras, CafMiFinca, CafMiCuenta,
│   │   │                CafMiConfiguracion, CafMisVentas, _shared/ (CafLayout, CafSidebar)
│   │   └── (AuthScreen, CatalogoPublico, CheckoutONE, AdminONE,
│   │        AdminKycCaficultores, PortalEmprendedor, etc.)
│   ├── components/      PortalCaficultor.tsx (tab router), PortalEmprendedor.tsx, ...
│   └── hooks/           useCaficultor.ts
├── components/
│   ├── cart/          CartButton.tsx, CartDrawer.tsx
│   ├── decor/         Hummingbird.tsx, GrainOverlay.tsx, ImageSlot.tsx, ...
│   └── layout/        Nav.tsx, Footer.tsx
├── features/
│   ├── caficultores/  B2B landing (Gen 1, frozen) — CafiNav, CafiHero, CafiCalculator,
│   │   └── components/ CafiBeneficios, CafiLista, CafiFAQ, CafiFinalCTA
│   ├── mayoristas/    B2B supply landing (Gen 1, frozen) — supplyFormService, useLoteReservado
│   ├── catalog/       useCatalog, useCaficultores, useActiveCycle, useLandingConfig, useShipping
│   ├── cart/          cartStore.ts (Zustand), cartSchema.ts, useCart.ts, shippingRules.ts
│   ├── checkout/      Checkout.tsx, adapters/, orderService.ts, checkoutService.ts
│   ├── marketplace/   procesoService.ts (used by ONE flows)
│   ├── contact/        Contacto.tsx
│   └── preventa/       Preventa.tsx, useCountdown.ts
├── shared/
│   ├── firebase.ts    Firebase config (reads VITE_FIREBASE_* env vars)
│   ├── money.ts       Integer-cents helpers
│   ├── queryClient.ts TanStack React Query singleton
│   ├── constants.ts
│   └── types/         cart.ts, catalog.ts, checkout.ts, firestore.ts
├── AppClientes.tsx     B2C root (Gen 1, frozen)
├── AppCaficultores.tsx B2B root (Gen 1, frozen)
├── AppMayoristas.tsx   B2B supply root (Gen 1, frozen)
├── AppONE.tsx          TunayWasi ONE root (Gen 2, active — see section above)
├── main.tsx           Bootstraps correct app via VITE_APP_TARGET
└── vite-env.d.ts      Types VITE_APP_TARGET, VITE_FIREBASE_* (VITE_EMAILJS_* solo en la tienda antigua)
```

## Critical patterns

### Money
All prices stored as **integer cents**. Use `src/shared/money.ts`:
```ts
Money.toCents(19.90)      // → 1990
Money.fromCents(1990)     // → 19.90
Money.formatPEN(1990)     // → "S/ 19.90"
```
Never do float arithmetic on prices.

### Cart state (Zustand)
```ts
import { cartStore } from '@/features/cart/cartStore';
cartStore.getState().add(item)   // CartItemSchema-validated
cartStore.getState().inc(sku)
cartStore.getState().dec(sku)
cartStore.getState().remove(sku)
cartStore.getState().clear()
```
Components subscribe via `useCart` hook (`src/features/cart/useCart.ts`).

### Checkout adapters
`src/features/checkout/adapters/` — one file per gateway: `niubizAdapter.ts`, `stripeAdapter.ts`, `yapePlinAdapter.ts`. Each exports `async execute(payload)`. Replace body with real SDK call to go live.

### Catalog data
Firestore data fetched via TanStack Query hooks in `src/features/catalog/`:
- `useCatalog()` — products
- `useCaficultores()` — producer profiles
- `useActiveCycle()` — pre-sale cycle (countdown, delivery dates)
- `useLandingConfig()` — hero metrics, grind options, WhatsApp number

### SCA pricing
B2B calculator (`CafiCalculator.tsx`) uses hardcoded tiers. Live tiers live in Firestore `configuration/pricing` — wire via a new hook when ready.

### Path alias
`@/` resolves to `src/`. Use it for all internal imports.

## Design system

| Token | Hex | Notes |
|-------|-----|-------|
| Cream | `#f2e0cc` | B2C background |
| Deep green | `#1f3028` | B2B background; B2C dark sections |
| Terracotta | `#c96e4b` | CTAs, primary accents |
| Sage | `#8faf8a` | Secondary, success states |
| Tan | `#c4b297` | Muted text |
| Dark brown | `#533b22` | Shadows, captions |

Fonts: Cormorant Garamond, Montserrat, Mulish, Bowlby One SC, JetBrains Mono — all loaded via Google Fonts in `index.html`.

## Pre-launch items

### B2C
- [ ] `src/components/decor/ImageSlot.tsx` — swap placeholders with real images
- [ ] `src/components/decor/Hummingbird.tsx` — replace with official brand SVG
- [ ] Checkout stock check → real `POST /api/stock/check`
- [ ] Hardcoded May 2026 delivery dates in `Preventa.tsx` + `CartDrawer.tsx`

### B2B caficultores
- [ ] `CafiLista.tsx` submit handler → wire to `POST /api/caficultores/waitlist`
- [ ] `CafiCalculator.tsx` SCA tiers → pull from Firestore `configuration/pricing`
- [ ] Set `VITE_APP_TARGET=caficultores` on caficultores subdomain hosting

## Working guidelines

### Git
- All commit messages in **English**.
- Max 100 chars subject; format: `type: short description`.

### Branding compliance
- All visual changes must use design tokens above — no new colors, fonts, or spacing.
- Check `src/components/` and `src/features/` before creating new components.

### Ambiguity
- Ask before implementing when requirements are unclear or conflict with existing patterns.
- Two valid approaches → present trade-offs, wait for decision.

## MCP Tools: code-review-graph

**Use graph tools BEFORE Grep/Glob/Read.**

| Tool | Use when |
|------|----------|
| `detect_changes` | Reviewing code changes |
| `get_impact_radius` | Blast radius of a change |
| `get_affected_flows` | Which execution paths are impacted |
| `query_graph` | Callers, callees, imports, tests |
| `semantic_search_nodes` | Find by name or keyword |
| `get_architecture_overview` | High-level structure |
| `refactor_tool` | Renames, dead code |

Graph auto-updates on file changes via hooks.
