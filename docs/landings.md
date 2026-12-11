# Landings TunayWasi — Documentación

Última actualización: diciembre 2026 · rama `qa_one`

Tres landings públicos para las tres audiencias del marketplace. Todos usan el mismo design system dark-forest (`#1f3028` fondo, terracota `#c96e4b` CTAs, sage `#8faf8a` detalles). Ninguno requiere cuenta para ser visto.

---

## Índice

- [/para-caficultores — LandingCaficultores.tsx](#para-caficultores)
- [/para-compras-b2c — LandingEmprendedor.tsx](#para-compras-b2c)
- [/para-compras-b2b — LandingCompradorB2B.tsx](#para-compras-b2b)
- [Design system compartido](#design-system)
- [Historial de fixes CRO](#historial-cro)

---

## /para-caficultores

**Archivo:** `src/one/components/LandingCaficultores.tsx`  
**Audiencia:** Caficultores peruanos que quieren vender su café sin acopiador  
**CTA primario:** Registrar finca → `/login`  
**CTA secundario:** Descargar app Android (modal con tabs email/WhatsApp)  
**Lead magnet:** Guía gratuita de concursos (WhatsApp directo)

### Flujo de secciones

| # | Componente | Propósito CRO |
|---|---|---|
| 1 | `Nav` | Logo + links + CTA "Quiero acceso beta" fijo en top |
| 2 | `Hero` | Headline de dolor, 2 CTAs, cintillo de confianza |
| 3 | `SeccionSocialProof` | Anchoring: stats que validan que la plataforma ya existe |
| 4 | `SeccionDolor` | Narrativa pain → solución antes de explicar el producto |
| 5 | `SeccionInstalacion` | 5 pasos del flujo registro→primer pedido |
| 6 | `SeccionFuncionalidades` | 6 cards de features del portal caficultor |
| 7 | `SeccionBeneficios` | 4 razones de valor (precio, visibilidad, comisión, origen) |
| 8 | `SeccionFAQ` | 5 objeciones respondidas |
| 9 | `SeccionCTA` | CTA de cierre con copy emocional |

### Copy clave

**H1 hero:**
> "El acopiador fija el precio.  
> En TunayWasi, lo fijás vos."

**Subhéadline:**
> "Publica tu café. Fija tu precio. Conecta directamente con cafeterías y negocios de todo el Perú — sin acopiador en el medio."

**Cintillo hero (risk reversal):**
> "Sin comisión · Sin contrato · Sin mínimo de stock"

**SeccionDolor headline:**
> "Cajamarca, Junín, San Martín. Regiones que producen café que vale S/80 el kilo en Lima."

**SeccionDolor copy:**
> "El caficultor que lo cultivó cobró S/6. TunayWasi existe para cambiar ese número."

**CTA final H2:**
> "Tu finca. Tu precio. Tu comprador."

### SeccionSocialProof — stats

| Número | Label |
|---|---|
| +15 | caficultores en la beta |
| Cajamarca · Junín · San Martín · Amazonas · Cusco | regiones productoras |
| S/0 | de comisión durante la beta |

### FAQ — objeciones cubiertas

1. ¿Cómo cobro? ¿Cuándo me llega el dinero?
2. ¿Qué pasa si el comprador no paga o devuelve el pedido?
3. ¿Y si no tengo suficiente stock para cubrir el pedido?
4. ¿Tengo que tostar yo o puedo vender verde?
5. ¿Desde qué región del Perú puedo vender?

### Objeciones sin counter (gaps pendientes)

- **"¿Me van a cobrar después?"** — se menciona 0% pero sin plazo explícito de aviso
- **"¿No es lo mismo que un acopiador digital?"** — SeccionDolor existe pero sin comparación numérica directa S/6 vs S/25–90

### Pasos del onboarding (SeccionInstalacion)

1. Regístrate — web o Android, número o correo
2. Completa tu perfil — finca, DNI/RUC, validación. **SLA: 2–3 días hábiles, aviso por WhatsApp**
3. Publica en borrador — mientras validan, sin esperar
4. Validado → catálogo — revisión y publicación
5. Recibe pedidos y cobra — notificación, despacho, chat, pago

---

## /para-compras-b2c

**Archivo:** `src/one/components/LandingEmprendedor.tsx`  
**Audiencia:** Consumidores finales que quieren comprar café de especialidad peruano en casa  
**CTA primario:** Scroll a SeccionTiposCafe (in-page, no expulsa del funnel)  
**CTA secundario:** Obtener guía gratuita de preparación  
**Lead magnets:** Guía de preparación en casa (email via `GuiaForm`) + App Android (email/WhatsApp via `BetaRegistro`)

### Flujo de secciones

| # | Componente | Propósito CRO |
|---|---|---|
| 1 | `Nav` | Logo + "Ver catálogo" + "Obtener guía gratuita" + CTA beta |
| 2 | `Hero` | Headline emocional, 2 CTAs, risk reversal visible |
| 3 | `SeccionSocialProof` | Stats + regiones nombradas |
| 4 | `SeccionTiposCafe` | 3 tipos de café (tostado, molido, distintos orígenes) |
| 5 | `SeccionProductores` | Propuesta de trazabilidad real (fotos, historial, origen) |
| 6 | `SeccionInstalacion` | 4 pasos del flujo explorar→comprar |
| 7 | `SeccionFuncionalidades` | 6 cards de features del portal comprador |
| 8 | `SeccionLlevateAlgo` | Lead magnets con tabs: Guía preparación / App Android |
| 9 | `SeccionFAQ` | 6 objeciones respondidas |
| 10 | `SeccionCTA` | CTA de cierre |

### Copy clave

**H1 hero:**
> "El caficultor de Cajamarca  
> toma la foto de su finca.  
> Vos la ves antes de comprar."

**Subhéadline:**
> "Café peruano con origen real, fotos del lote y perfil del productor. Directo a tu casa — sin historias inventadas."

**Cintillo hero (risk reversal):**
> "Sin cuenta para explorar · Desde 250g · Sin contrato"

**CTA final:**
> "Encuentra tu caficultor. Haz tu primer pedido hoy."

### SeccionSocialProof — stats

| Número | Label |
|---|---|
| +15 | caficultores en el catálogo |
| Cajamarca · Junín · San Martín · Amazonas · Cusco | regiones productoras |
| Desde 250g | sin mínimo de compra |

### SeccionTiposCafe — cards

| Tipo | Subtítulo |
|---|---|
| Café tostado | Para disfrutar en casa |
| Café molido | Listo para preparar |
| Distintos orígenes | Cajamarca · Junín · Cusco · San Martín |

> **Nota:** La tarjeta "Café verde" (B2B) fue removida de este landing — es contenido para compradores con RUC y confundía a la audiencia B2C.

### SeccionLlevateAlgo — tabs

- **Tab "Guía de preparación":** form email via `GuiaForm` (segmento: b2c)
- **Tab "App Android":** form email via `BetaRegistro` (origen: landing-b2c-app) + alternativa WhatsApp directo

### FAQ — objeciones cubiertas

1. ¿El café llega listo para preparar?
2. ¿Puedo devolver si mi pedido llega en mal estado? *(agregado en CRO audit)*
3. ¿Puedo ver el catálogo antes de crear cuenta?
4. ¿Cómo llega el café a mi casa?
5. ¿Cómo pago?
6. ¿Puedo pedir poco para probar?
7. ¿Qué pasa si tengo un problema con mi pedido?

### Objeciones sin counter (gaps pendientes)

- **"¿Vale pagar más que en el súper?"** — sin comparación de valor explícita
- **"¿Es seguro pagar acá?"** — logos de Yape/banco no visibles antes del checkout

---

## /para-compras-b2b

**Archivo:** `src/one/components/LandingCompradorB2B.tsx`  
**Audiencia:** Cafeterías, tostadurías y negocios que abastecen café verde o tostado  
**CTA primario:** Activar cuenta B2B → `/registro?rol=buyer_b2b`  
**CTA secundario:** Recibir plantilla de costos de abastecimiento (form en hero)  
**Requisito:** RUC de empresa para activar cuenta B2B

### Flujo de secciones

| # | Componente | Propósito CRO |
|---|---|---|
| 1 | `Nav` | Logo + "Ver catálogo" + "Compra personal" + CTA "Activar cuenta B2B" |
| 2 | `Hero` | Layout 2-col: texto izq + `HeroForm` der (plantilla gratuita) |
| 3 | `SeccionSocialProof` | Stats incluyendo "50 cupos a tarifa beta 0%" |
| 4 | `SeccionDolor` | Narrativa de lote que no llegó como prometido |
| 5 | `SeccionBeneficios` | 3 cards: comisión 0%, muestras previas, documentación del lote |
| 6 | `SeccionProductores` | Conexión directa productor-negocio, foto real, regiones |
| 7 | `SeccionComoFunciona` | 3 pasos del flujo B2B |
| 8 | `SeccionMuestras` | Detalle del sistema de muestras previas |
| 9 | `SeccionFuncionalidades` | 6 cards de features de cuenta B2B |
| 10 | `SeccionPlantilla` | Form plantilla gratuita (repetido para los que scrollean) |
| 11 | `SeccionFAQ` | 7 objeciones respondidas |
| 12 | `SeccionCTA` | CTA doble: activar cuenta + WhatsApp directo |

### Copy clave

**H1 hero:**
> "Café peruano  
> con trazabilidad real.  
> Probalo antes de comprometerte."

**Subhéadline:**
> "Accedé a lotes de Cajamarca, Junín, San Martín y más. Revisá origen, proceso y documentos. Pedí muestra antes de cerrar el volumen."

**Cintillo:**
> "0% comisión durante la beta · RUC requerido"

**SeccionDolor headline:**
> "Compraste un lote de 50 kg. Te prometieron Cajamarca SHB."

**SeccionDolor copy:**
> "Lo que llegó estaba sobre-tostado y no había forma de saber de qué finca venía. Sin trazabilidad, sin reclamo posible."

### SeccionSocialProof — stats

| Número | Label |
|---|---|
| +15 | productores en catálogo |
| Cajamarca · Junín · San Martín · Amazonas · Cusco | regiones productoras |
| 50 cupos | a tarifa beta 0% |

### HeroForm — lead magnet

Formulario inline en la columna derecha del hero. Campos: nombre, nombre de empresa, email de empresa. Envía a `POST /api/leads` con `segmento: 'b2b'`. Al completar: confirmación + botón "Explorar catálogo".

> En mobile el hero colapsa a 1 columna y el formulario se oculta. Aparece una versión debajo del hero (`b2b-form-mobile-wrapper`).

### Comisión beta — urgencia

> "Los primeros 50 negocios en activar cuenta B2B mantienen la tarifa beta por 12 meses. Después: 5% sobre el valor neto + IGV. Cualquier cambio se comunica con 30 días de anticipación."

### FAQ — objeciones cubiertas

1. ¿Qué necesito para activar mi cuenta B2B?
2. ¿Cuánto tarda la validación de mi cuenta B2B? — **SLA: 2–3 días hábiles** *(agregado en CRO audit)*
3. ¿Qué medios de pago están disponibles?
4. ¿Puedo pedir muestra antes de comprar el lote completo?
5. ¿Qué tipos de café puedo comprar?
6. ¿La comisión del 0% es permanente?
7. ¿Qué pasa si el lote no es lo que esperaba? *(agregado en CRO audit)*

### Objeciones sin counter (gaps pendientes)

- **"¿TunayWasi es confiable para volumen B2B?"** — sin testimoniales de negocios reales
- **"¿Hay lotes de mi perfil disponibles ahora?"** — sin indicador de disponibilidad en tiempo real

---

## Design system

Tokens compartidos por los 3 landings (inyectados vía CSS en modo `html.<landing>-mode`):

| Token | Valor | Uso |
|---|---|---|
| `--tw-bg` | `#1f3028` | Fondo principal |
| `--tw-bg-alt` | `#182520` | Fondo alternado de secciones |
| `--tw-card` | `#2a3d33` | Cards y formularios |
| `--tw-text` | `#f4ece1` | Texto principal |
| `--tw-text-muted` | `#c4b297` | Texto secundario / tan |
| `--tw-terra` | `#c96e4b` | CTAs primarios, acentos |
| `--tw-terra-h` | `#b85a3a` | Hover de CTAs |
| `--tw-sage` | `#8faf8a` | CTAs secundarios, detalles |
| `--tw-border` | `#c4b29722` | Bordes sutiles |

**Tipografías:** Cormorant Garamond (headings) · Montserrat (body) · Bowlby One SC (chips/labels) · JetBrains Mono (metadata/cintillos)

**Átomos compartidos** (definidos en cada landing, sin componente global):
- `Chip` — etiqueta de sección con borde
- `CTABtn` — botón pill con variante primary/secondary
- `H2` — heading de sección con clamp responsivo

---

## Historial CRO

Fixes aplicados en diciembre 2026 (commit `7776643`):

### Ronda 1 — Priority fixes del conversion audit (53-point framework)

| Fix | Landing |
|---|---|
| Hero simplificado a 2 CTAs (eliminado tercer CTA de concursos) | Caficultores |
| `SeccionDolor` creada con narrativa S/6 vs S/80 | Caficultores |
| `SeccionSocialProof` con stats debajo del hero | Caficultores |
| H2 CTA final reescrito: "Tu finca. Tu precio. Tu comprador." | Caficultores |
| Subhéadline hero actualizado | Caficultores |
| CTA primario corregido: scroll in-page en lugar de `navigate('/')` | B2C |
| Tarjeta "Café verde" (B2B) removida de `SeccionTiposCafe` | B2C |
| Risk reversal ("Sin contrato · Sin membresía") subido al hero | B2C |
| `SeccionApp` + `SeccionGuia` fusionadas en `SeccionLlevateAlgo` con tabs | B2C |
| Subhéadline emocional del caficultor de Cajamarca | B2C |
| Hero convertido a layout 2-col con `HeroForm` en columna derecha | B2B |
| `SeccionDolor` con narrativa del lote prometido que no llegó | B2B |
| `SeccionSocialProof` con contador de cupos beta | B2B |
| Copy de overlay de foto promovido a blockquote en `SeccionMuestras` | B2B |
| Urgencia en comisión 0%: "primeros 50 negocios · 12 meses" | B2B |

### Ronda 2 — Fixes del O/CO audit + funnel audit

| Fix | Landing |
|---|---|
| `SeccionDolor` reordenada ANTES de `SeccionInstalacion` | Caficultores |
| Regiones nombradas en `SeccionSocialProof` (5 nombres, no "5 regiones") | Caficultores + B2B + B2C |
| SLA de validación "2–3 días hábiles" en Paso 2 del onboarding | Caficultores |
| H1 hero reescrito: "El acopiador fija el precio. / En TunayWasi, lo fijás vos." | Caficultores |
| Cintillo "Sin comisión · Sin contrato · Sin mínimo de stock" | Caficultores |
| H1 hero reescrito: "Café peruano / con trazabilidad real. / Probalo antes de comprometerte." | B2B |
| Subhéadline hero reescrito con regiones nombradas | B2B |
| FAQ nuevo: SLA validación cuenta B2B | B2B |
| FAQ nuevo: política de disputa post-compra | B2B |
| H1 hero reescrito: "El caficultor de Cajamarca / toma la foto de su finca. / Vos la ves antes de comprar." | B2C |
| Subhéadline: "sin historias inventadas" | B2C |
| Risk reversal mejorado: "Sin cuenta para explorar · Desde 250g · Sin contrato" | B2C |
| FAQ nuevo: devolución si llega en mal estado | B2C |
| `SeccionSocialProof` agregada con regiones nombradas | B2C |

### Pendiente (requiere contenido real, no código)

- Testimoniales de beta users con nombre, foto y ciudad (impacto: mayor salto de Proof score)
- Pre-sell content (Reel/post "S/6 vs S/80") para elevar Message Match del tráfico frío
- Email follow-up post-registro para los 3 segmentos
- Señales de seguridad de pago visibles antes del checkout (B2C)
- Comparación de valor vs supermercado con precio real (B2C)
