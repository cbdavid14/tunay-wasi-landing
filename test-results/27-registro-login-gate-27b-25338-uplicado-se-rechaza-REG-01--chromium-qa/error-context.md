# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: 27-registro-login-gate.spec.ts >> 27b — Unicidad y formato DNI/RUC (REG-01→REG-04) >> 14 — DNI B2C duplicado se rechaza (REG-01)
- Location: e2e/27-registro-login-gate.spec.ts:276:3

# Error details

```
Error: expect(received).toMatch(expected)

Expected pattern: /Bienvenid/i
Received string:  "
  ☕Configurando
tu cuenta…Un momento, estamos creando tu perfil en TunayWasi.
        @media (min-width: 768px) {
          .tw-auth-hero { display: flex !important; flex: 0 0 420px; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes gldot { 0%,80%,100% { transform: scale(0.6); opacity: 0.5; } 40% { transform: scale(1); opacity: 1; } }
      ☕Creando tu cuenta…Configurando tu perfil en TunayWasi·····
"
```

# Test source

```ts
  184 |     // Debe mostrar mensaje de error (no navegar al portal)
  185 |     expect(body).toMatch(/error|incorrecto|inválido|no encontr|usuario|contraseña/i)
  186 |     // History API: URL sigue en /login
  187 |     expect(page.url()).toMatch(/\/login/)
  188 |   })
  189 | 
  190 |   test('11 — B2C puede iniciar sesión correctamente (US-02)', async ({ page }) => {
  191 |     await loginEmail(page, USERS.cliente.email, USERS.cliente.password)
  192 |     // Tras login exitoso, va al catálogo o portal
  193 |     expect(page.url()).not.toMatch(/\/login/)
  194 |     const body = await page.locator('body').textContent()
  195 |     expect(body).toMatch(/catálogo|café|tunay|portal|hola/i)
  196 |   })
  197 | })
  198 | 
  199 | // ── REG-01 → REG-04 · Unicidad y formato de DNI/RUC (iter.13) ─────────────────
  200 | // Los tests 14 y 15 crean cuentas reales en QA (email único por ejecución) y requieren
  201 | // firestore.rules desplegadas con la colección one_documentos.
  202 | 
  203 | const PASS_QA = 'Tunay2026!'
  204 | const emailQA = (tag: string) => `qa+${tag}-${Date.now()}@tunaywasi.qa`
  205 | 
  206 | async function paso1Emprendedor(page: Page, email: string) {
  207 |   await irA(page, '/registro-emprendedor')
  208 |   // Paso 0: "¿Cómo quieres registrarte?" → Negocio → Continuar
  209 |   await page.getByRole('button', { name: /Negocio/ }).click()
  210 |   await page.getByRole('button', { name: /Continuar/ }).click()
  211 |   await page.getByPlaceholder('María García López').waitFor({ timeout: 10_000 })
  212 |   await page.getByPlaceholder('María García López').fill('QA Unicidad RUC')
  213 |   await page.getByPlaceholder('compras@empresa.com').fill(email)
  214 |   await page.getByPlaceholder('+51 1 480 0000').fill('+51 999 000 010')
  215 |   await page.getByPlaceholder('Mín. 8 chars + 1 número').fill(PASS_QA)
  216 |   await page.getByPlaceholder('Repite').fill(PASS_QA)
  217 |   await page.getByRole('button', { name: /siguiente/i }).click()
  218 |   await page.getByPlaceholder('20XXXXXXXXX').waitFor({ timeout: 8000 })
  219 | }
  220 | 
  221 | async function registrarB2C(browser: Browser, dni: string): Promise<string> {
  222 |   const ctx = await browser.newContext()   // contexto limpio: sin sesión previa
  223 |   const page = await ctx.newPage()
  224 |   await irA(page, '/registro')
  225 |   await page.getByPlaceholder('Juan Pérez').fill('QA Unicidad DNI')
  226 |   await page.getByPlaceholder('tu@correo.com').fill(emailQA('dni'))
  227 |   await page.getByPlaceholder('+51 987 654 321').fill('+51 999 000 011')
  228 |   await page.getByPlaceholder('Mínimo 8 caracteres + 1 número').fill(PASS_QA)
  229 |   await page.getByPlaceholder('Repite').fill(PASS_QA)
  230 |   await page.getByRole('button', { name: /siguiente/i }).click()
  231 |   await page.getByPlaceholder('12345678').first().fill(dni)
  232 |   await page.getByRole('button', { name: /crear cuenta/i }).click()
  233 |   await page.waitForTimeout(5000)
  234 |   const body = (await page.locator('body').textContent()) ?? ''
  235 |   await ctx.close()
  236 |   return body
  237 | }
  238 | 
  239 | async function registrarB2B(browser: Browser, ruc: string): Promise<string> {
  240 |   const ctx = await browser.newContext()
  241 |   const page = await ctx.newPage()
  242 |   await paso1Emprendedor(page, emailQA('ruc'))
  243 |   await page.getByPlaceholder('20XXXXXXXXX').fill(ruc)
  244 |   await page.waitForTimeout(1500)   // simulación SUNAT (900 ms)
  245 |   await page.getByPlaceholder('Av. República de Panamá 3030, San Isidro').fill('Av. QA 123, Lima')
  246 |   await page.getByRole('button', { name: /siguiente/i }).click()
  247 |   await page.getByRole('button', { name: /crear cuenta/i }).click()
  248 |   await page.waitForTimeout(5000)
  249 |   const body = (await page.locator('body').textContent()) ?? ''
  250 |   await ctx.close()
  251 |   return body
  252 | }
  253 | 
  254 | test.describe('27b — Unicidad y formato DNI/RUC (REG-01→REG-04)', () => {
  255 | 
  256 |   test('12 — RUC con dígito verificador inválido se rechaza (REG-04)', async ({ page }) => {
  257 |     await paso1Emprendedor(page, emailQA('ruc-inv'))
  258 |     await page.getByPlaceholder('20XXXXXXXXX').fill('20601234567')   // dígito verificador incorrecto
  259 |     await expect(page.getByText(/dígito verificador/i).first()).toBeVisible()
  260 |   })
  261 | 
  262 |   test('13 — Cooperativa pide el RUC 20 de la cooperativa y rechaza RUC 10 (TRIB-04 · REG-03)', async ({ page }) => {
  263 |     await irA(page, '/registro-caficultor')
  264 |     await page.getByPlaceholder('María Quispe Condori').fill('QA Socio Cooperativa')
  265 |     await page.getByPlaceholder('+51 987 654 321').fill('+51 999 000 012')
  266 |     await page.getByPlaceholder('tu@correo.com').fill(emailQA('coop'))
  267 |     await page.getByPlaceholder('Mínimo 8 caracteres + 1 número').fill(PASS_QA)
  268 |     await page.getByPlaceholder('Repite').fill(PASS_QA)
  269 |     await page.getByRole('button', { name: /siguiente/i }).click()
  270 |     await page.getByText('Cooperativa', { exact: true }).click()
  271 |     await expect(page.getByText(/RUC de tu cooperativa/i)).toBeVisible()
  272 |     await page.getByPlaceholder('20123456789').fill(rucConDigito('1012345678'))  // RUC 10 válido, pero no es de cooperativa
  273 |     await expect(page.getByText(/debe empezar con 20/i).first()).toBeVisible()
  274 |   })
  275 | 
  276 |   test('14 — DNI B2C duplicado se rechaza (REG-01)', async ({ browser }) => {
  277 |     test.setTimeout(120_000)
  278 |     const dni = dniUnico()
  279 |     const primero = await registrarB2C(browser, dni)
  280 |     expect(primero).not.toMatch(/ya está registrado/i)
  281 |     // El primer alta debe completarse de verdad (antes fallaba por `negocio: undefined` y el test
  282 |     // pasaba igual porque el DNI quedaba reservado por el alta fallida)
  283 |     expect(primero).not.toMatch(/No se pudo crear tu cuenta|Error al registrar/i)
> 284 |     expect(primero).toMatch(/Bienvenid/i)
      |                     ^ Error: expect(received).toMatch(expected)
  285 |     const segundo = await registrarB2C(browser, dni)
  286 |     expect(segundo).toMatch(/DNI ya está registrado/i)
  287 |   })
  288 | 
  289 |   test('15 — RUC B2B duplicado se rechaza (REG-02)', async ({ browser }) => {
  290 |     test.setTimeout(120_000)
  291 |     const ruc = rucUnico()
  292 |     const primero = await registrarB2B(browser, ruc)
  293 |     expect(primero).not.toMatch(/ya está registrado/i)
  294 |     expect(primero).not.toMatch(/No se pudo crear tu cuenta|Error al registrar/i)
  295 |     const segundo = await registrarB2B(browser, ruc)
  296 |     expect(segundo).toMatch(/RUC ya está registrado/i)
  297 |   })
  298 | })
  299 | 
  300 | 
  301 | // ── 27c — Embudo de onboarding (iter.16) ─────────────────────────────────────
  302 | // Verifica que los pasos del onboarding se ENVÍAN a Firestore (one_analytics). Antes de iter.16
  303 | // la colección no tenía regla y todos los eventos se perdían en silencio.
  304 | // Se inspecciona el tráfico de escritura de Firestore (WebChannel) buscando el evento.
  305 | test.describe('27c — Embudo de onboarding (iter.16)', () => {
  306 |   test('16 — /login registra el paso "bienvenida" en one_analytics', async ({ page }) => {
  307 |     const escrito = page.waitForRequest(
  308 |       req => req.method() === 'POST' && req.url().includes('firestore.googleapis.com') &&
  309 |         (req.postData() ?? '').includes('onboarding_paso') && (req.postData() ?? '').includes('bienvenida'),
  310 |       { timeout: 20_000 },
  311 |     )
  312 |     await irA(page, '/login')
  313 |     const req = await escrito
  314 |     const body = req.postData() ?? ''
  315 |     expect(body).toContain('onboardingId')
  316 |     expect(body).toMatch(/P1/)                       // puerta: bienvenida
  317 |     expect(body).not.toMatch(/@tunaywasi|@gmail/)     // sin PII
  318 |   })
  319 | 
  320 |   test('17 — /registro registra el paso "cuenta" con puerta P3', async ({ page }) => {
  321 |     const escrito = page.waitForRequest(
  322 |       req => req.method() === 'POST' && req.url().includes('firestore.googleapis.com') &&
  323 |         (req.postData() ?? '').includes('onboarding_paso') && (req.postData() ?? '').includes('P3'),
  324 |       { timeout: 20_000 },
  325 |     )
  326 |     await irA(page, '/registro')
  327 |     const body = (await escrito).postData() ?? ''
  328 |     expect(body).toContain('cuenta')
  329 |   })
  330 | })
  331 | 
  332 | // ── 27d — Retorno tras login (web 3.1 · AUTH-04 · GAP-F01-09/10) ─────────────
  333 | // Un único destino tras el acceso: carrito → página de origen (returnTo) → portal del rol.
  334 | test.describe('27d — Retorno tras login (AUTH-04)', () => {
  335 |   async function loginDesdeFormulario(page: Page, email: string, password: string) {
  336 |     const btnEmail = page.getByRole('button', { name: /ya tienes cuenta.*ingresar|continuar con email|ingresar con email/i }).first()
  337 |     await btnEmail.or(page.getByPlaceholder('tu@email.com')).first().waitFor({ timeout: 15_000 }).catch(() => {})
  338 |     if (await btnEmail.isVisible().catch(() => false)) await btnEmail.click()
  339 |     await page.getByPlaceholder('tu@email.com').waitFor({ timeout: 10_000 }).catch(() => {})
  340 |     await page.getByPlaceholder('tu@email.com').fill(email)
  341 |     await page.getByPlaceholder('••••••••').fill(password)
  342 |     await page.getByRole('button', { name: /ingresar →/i }).click()
  343 |     await page.waitForFunction(() => !window.location.pathname.startsWith('/login'), undefined, { timeout: 20_000 })
  344 |   }
  345 | 
  346 |   test('18 — "Ingresar" del header vuelve a la página de origen tras el login', async ({ page }) => {
  347 |     await irA(page, '/?origen=e2e-retorno')
  348 |     // En móvil (≤480 px) .header-login-btn está oculto; se accede desde el menú ☰
  349 |     const btnHeaderLogin = page.locator('a.header-login-btn').first()
  350 |     if (await btnHeaderLogin.isVisible({ timeout: 3000 }).catch(() => false)) {
  351 |       await btnHeaderLogin.click()
  352 |     } else {
  353 |       await abrirMenuHamburguesa(page)
  354 |       await page.locator('nav').getByRole('link', { name: /^Ingresar$/i }).first().click()
  355 |     }
  356 |     await page.waitForURL(/\/login/, { timeout: 10_000 })
  357 |     await esperarCarga(page)
  358 |     await loginDesdeFormulario(page, USERS.cliente.email, USERS.cliente.password)
  359 |     await page.waitForTimeout(1500)
  360 |     const url = new URL(page.url())
  361 |     expect(url.pathname).toBe('/')
  362 |     expect(url.search).toContain('origen=e2e-retorno')   // antes: siempre /portal
  363 |   })
  364 | 
  365 |   test('19 — Con carrito, tras el login va a /checkout (destino único)', async ({ page }) => {
  366 |     await irA(page, '/')
  367 |     await page.evaluate(() => localStorage.setItem('one_carrito_items', JSON.stringify([{
  368 |       producto: { id: 'producto-001', nombre: 'Bourbon Lavado — Finca La Coipa', precioBaseKgCents: 45000, caficultorId: 'caficultor-001', caficultorNombre: 'Segundo Rojas Herrera' },
  369 |       formato: '1kg', qty: 1,
  370 |     }])))
  371 |     await irA(page, '/login')
  372 |     await loginDesdeFormulario(page, USERS.cliente.email, USERS.cliente.password)
  373 |     await page.waitForTimeout(2000)
  374 |     expect(new URL(page.url()).pathname).toBe('/checkout')   // antes AppONE podía mandar a /portal
  375 |   })
  376 | 
  377 |   test('20 — 🔒 de la tarjeta (guest) va a "¿Cómo usarás TunayWasi?" (/login?registro=1)', async ({ page }) => {
  378 |     await irA(page, '/')
  379 |     const candado = page.locator('.sc-product-card .sc-add-btn').first()
  380 |     await expect(candado).toBeVisible({ timeout: 10_000 })
  381 |     await candado.click()
  382 |     await page.waitForURL(/\/login\?registro=1/, { timeout: 10_000 })
  383 |     await esperarCarga(page)
  384 |     await expect(page.getByText(/¿Cómo usarás TunayWasi\?/i).first()).toBeVisible({ timeout: 10_000 })
```