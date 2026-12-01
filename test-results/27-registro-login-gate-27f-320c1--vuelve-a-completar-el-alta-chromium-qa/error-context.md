# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: 27-registro-login-gate.spec.ts >> 27f — Alta caficultor por /login (BUG-REG-04/05/06) >> 27 — BUG-REG-04: un seller a medias (sin bloque caficultor) vuelve a completar el alta
- Location: e2e/27-registro-login-gate.spec.ts:605:3

# Error details

```
TimeoutError: page.waitForURL: Timeout 30000ms exceeded.
=========================== logs ===========================
waiting for navigation until "load"
============================================================
```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - generic [ref=f1e5]:
    - generic [ref=f1e6]: 🌱
    - heading "Tu café, tu precio." [level=1] [ref=f1e7]
    - paragraph [ref=f1e8]: Conectamos tu lote directamente con cafeterías peruanas que buscan café de especialidad.
    - generic [ref=f1e9]:
      - generic [ref=f1e10]:
        - generic [ref=f1e11]: 💰
        - generic [ref=f1e12]:
          - generic [ref=f1e13]: Tú fijas el precio
          - generic [ref=f1e14]: Ingresa tus costos y elige tu margen.
      - generic [ref=f1e15]:
        - generic [ref=f1e16]: 🌿
        - generic [ref=f1e17]:
          - generic [ref=f1e18]: Sin comisión en fase 1
          - generic [ref=f1e19]: Mientras validamos el modelo, el 100% es tuyo.
      - generic [ref=f1e20]:
        - generic [ref=f1e21]: 📊
        - generic [ref=f1e22]:
          - generic [ref=f1e23]: Dashboard de pedidos
          - generic [ref=f1e24]: Gestiona stock, despachos y pagos.
  - generic [ref=f1e26]:
    - button "← Volver" [ref=f1e27] [cursor=pointer]
    - generic [ref=f1e32]: Paso 3 de 3
    - heading "Verifica tu identidad" [level=2] [ref=f1e33]
    - generic [ref=f1e34]: Necesario para recibir pagos y publicar lotes.
    - paragraph [ref=f1e35]: Error al guardar tu perfil. Intenta de nuevo.
    - generic [ref=f1e36]: Número de DNI *
    - textbox "12345678" [ref=f1e37]: "11378215"
    - generic [ref=f1e38]: ✓ DNI válido
    - generic [ref=f1e39]:
      - generic [ref=f1e40]:
        - generic [ref=f1e41]: Foto frontal DNI *
        - img "DNI" [ref=f1e43] [cursor=pointer]
        - generic [ref=f1e44]: ✓ qa.png
      - generic [ref=f1e45]:
        - generic [ref=f1e46]: Selfie con DNI *
        - img "Selfie" [ref=f1e48] [cursor=pointer]
        - generic [ref=f1e49]: ✓ qa.png
    - generic [ref=f1e50]:
      - text: 📋
      - strong [ref=f1e51]: Verificación manual (24–48 horas hábiles)
      - text: — Tu cuenta quedará en revisión hasta que nuestro equipo valide tu identidad.
    - generic [ref=f1e52]: Número Yape *
    - textbox "+51 987 654 321" [ref=f1e53]: +51 999 222 333
    - generic [ref=f1e54]: Al número donde recibirás tus pagos. Debe ser titular del mismo DNI.
    - button "Crear cuenta →" [ref=f1e55] [cursor=pointer]
```

# Test source

```ts
  518 |     await irA(page, '/login?registro=1')
  519 |     const correo = emailQA('googlepending')
  520 |     // Se usa la MISMA instancia de Firebase Auth de la app (módulos servidos por Vite):
  521 |     // se crea un usuario Auth sin documento en one_usuarios, como un alta Google a medias.
  522 |     const uid = await page.evaluate(async ({ correo, pass }) => {
  523 |       const src = await (await fetch('/src/one/authService.ts')).text()
  524 |       const authUrl = src.match(/from\s+["']([^"']*firebase_auth[^"']*)["']/)![1]
  525 |       const fa = await import(/* @vite-ignore */ authUrl)
  526 |       const { auth } = await import(/* @vite-ignore */ '/src/shared/firebase.ts')
  527 |       const cred = await fa.createUserWithEmailAndPassword(auth, correo, pass)
  528 |       sessionStorage.setItem('one_google_pending_registro', JSON.stringify({ uid: cred.user.uid, nombre: 'QA Google', email: correo }))
  529 |       return cred.user.uid as string
  530 |     }, { correo, pass: PASS_QA })
  531 |     expect(uid).toBeTruthy()
  532 |     await page.reload()
  533 |     await esperarCarga(page)
  534 |     await page.getByRole('button', { name: /Soy Caficultor/ }).first().click()
  535 |     await expect(page.getByText('Paso 1 de 3').first()).toBeVisible({ timeout: 10_000 })
  536 |     const emailInput = page.locator('input[type=email]:visible').first()
  537 |     await expect(emailInput).toHaveValue(correo)
  538 |     await expect(emailInput).not.toBeEditable()
  539 |     // limpieza: borrar el usuario Auth de prueba
  540 |     await page.evaluate(async () => {
  541 |       const { auth } = await import(/* @vite-ignore */ '/src/shared/firebase.ts')
  542 |       await auth.currentUser?.delete()
  543 |       sessionStorage.removeItem('one_google_pending_registro')
  544 |     })
  545 |   })
  546 | })
  547 | 
  548 | // ── 27e — Acceso desde el menú ☰ en móvil (mobile-qa · Pixel 7) ──────────────
  549 | // El GlobalHeader oculta .header-login-btn y .header-register-btn en ≤480 px.
  550 | // Los tests de escritorio (secciones 27 y 27d) usan esos botones directamente;
  551 | // estos tests verifican el flujo equivalente a través del panel lateral.
  552 | test.describe('27e — Menú ☰: acceso en móvil', () => {
  553 | 
  554 |   test('23 — El botón ☰ abre el panel lateral (menú principal)', async ({ page }) => {
  555 |     await irA(page, '/')
  556 |     await abrirMenuHamburguesa(page)
  557 |     // El panel lateral muestra al menos un enlace de navegación
  558 |     const panel = page.locator('nav').filter({ hasText: /catálogo|caficultores/i }).first()
  559 |     await expect(panel).toBeVisible({ timeout: 5_000 })
  560 |   })
  561 | 
  562 |   test('24 — Menú ☰ (guest): "Ingresar" navega a /login', async ({ page }) => {
  563 |     await irA(page, '/')
  564 |     await abrirMenuHamburguesa(page)
  565 |     const btnIngresar = page.locator('nav').getByRole('link', { name: /^Ingresar$/i }).first()
  566 |     await expect(btnIngresar).toBeVisible({ timeout: 5_000 })
  567 |     await btnIngresar.click()
  568 |     await page.waitForURL(/\/login/, { timeout: 10_000 })
  569 |     expect(page.url()).toMatch(/\/login/)
  570 |   })
  571 | 
  572 |   test('25 — Menú ☰ (guest): "Crear cuenta" navega a /login?registro=1', async ({ page }) => {
  573 |     await irA(page, '/')
  574 |     await abrirMenuHamburguesa(page)
  575 |     const btnCrear = page.locator('nav').getByRole('link', { name: /crear cuenta/i }).first()
  576 |     await expect(btnCrear).toBeVisible({ timeout: 5_000 })
  577 |     await btnCrear.click()
  578 |     await page.waitForURL(/\/login/, { timeout: 10_000 })
  579 |     expect(page.url()).toMatch(/registro=1/)
  580 |     await esperarCarga(page)
  581 |     // Debe mostrar la selección de tipo de cuenta (¿Cómo usarás TunayWasi?)
  582 |     const body = await page.locator('body').textContent()
  583 |     expect(body).toMatch(/¿Cómo usarás TunayWasi\?|Soy Cliente|Soy Negocio|registro/i)
  584 |   })
  585 | 
  586 |   test('26 — Menú ☰: "Registrarme como caficultor" navega al registro de caficultor', async ({ page }) => {
  587 |     await irA(page, '/')
  588 |     await abrirMenuHamburguesa(page)
  589 |     const btnCaficultor = page.locator('nav').getByRole('link', { name: /registrarme como caficultor/i }).first()
  590 |     await expect(btnCaficultor).toBeVisible({ timeout: 5_000 })
  591 |     await btnCaficultor.click()
  592 |     await page.waitForTimeout(1000)
  593 |     const body = await page.locator('body').textContent()
  594 |     expect(body).toMatch(/caficultor|registr|productor/i)
  595 |   })
  596 | })
  597 | 
  598 | // ── 27f — Alta de caficultor por /login (AuthScreen) · QA 2026-11-27 ─────────
  599 | // BUG-REG-04: el alta terminaba en el paso 1 · BUG-REG-05: "Confirmar" sin comprobar ·
  600 | // BUG-REG-06: no había "Cerrar sesión". Crean cuentas reales en QA (datos desechables).
  601 | test.describe('27f — Alta caficultor por /login (BUG-REG-04/05/06)', () => {
  602 |   const vis = (page: Page, ph: string) => page.locator(`input[placeholder="${ph}"]:visible`).first()
  603 | 
  604 |   async function paso1Caficultor(page: Page, email: string, confirmar = PASS_QA) {
  605 |     await irA(page, '/login?registro=1')
  606 |     await page.getByRole('button', { name: /Soy Caficultor/ }).first().click()
  607 |     await expect(page.getByText('Paso 1 de 3').first()).toBeVisible({ timeout: 10_000 })
  608 |     await vis(page, 'María Quispe Condori').fill('QA Caficultor Login')
  609 |     await vis(page, '+51 987 654 321').fill('+51 999 222 333')
  610 |     await vis(page, 'tu@correo.com').fill(email)
  611 |     await vis(page, 'Mín. 8 chars + 1 núm').fill(PASS_QA)
  612 |     await vis(page, 'Repite').fill(confirmar)
  613 |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  614 |   }
  615 | 
  616 |   async function pasosFincaIdentidad(page: Page, dni: string) {
  617 |     await expect(page.getByText(/Paso 2 de 3|Tu finca/).first()).toBeVisible({ timeout: 15_000 })
> 618 |     const selects = page.locator('select:visible')
      |                ^ TimeoutError: page.waitForURL: Timeout 30000ms exceeded.
  619 |     await selects.nth(0).selectOption('Cajamarca')
  620 |     await vis(page, 'Ej. San Ignacio').fill('San Ignacio')
  621 |     await selects.nth(1).selectOption('Caturra')
  622 |     await selects.nth(2).selectOption('Honey')
  623 |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  624 |     await expect(page.getByText('Verifica tu identidad').first()).toBeVisible({ timeout: 10_000 })
  625 |     await vis(page, '12345678').fill(dni)
  626 |     // Fotos KYC obligatorias (be62d73): inputs file ocultos, DNI y selfie
  627 |     const files = page.locator('input[type=file]')
  628 |     await files.nth(0).setInputFiles(PNG_1X1)
  629 |     await files.nth(1).setInputFiles(PNG_1X1)
  630 |     await vis(page, '+51 987 654 321').fill('+51 999 222 333')
  631 |     await page.getByRole('button', { name: /Crear cuenta →/ }).first().click()
  632 |   }
  633 | 
  634 |   /** Lee one_usuarios/{uid actual} con la MISMA instancia de Firebase de la app (módulos de Vite). */
  635 |   async function perfilActual(page: Page) {
  636 |     return page.evaluate(async () => {
  637 |       const src = await (await fetch('/src/one/service.ts')).text()
  638 |       const fsUrl = src.match(/from\s+["']([^"']*firebase_firestore[^"']*)["']/)![1]
  639 |       const fs = await import(/* @vite-ignore */ fsUrl)
  640 |       const { auth, db } = await import(/* @vite-ignore */ '/src/shared/firebase.ts')
  641 |       const uid = auth.currentUser?.uid
  642 |       if (!uid) return null
  643 |       const snap = await fs.getDoc(fs.doc(db, 'one_usuarios', uid))
  644 |       const d = snap.data() ?? {}
  645 |       return { rol: d.rol, dni: d.caficultor?.dni, yape: d.caficultor?.yape, region: d.caficultor?.region, onboarding: d.onboarding?.estado }
  646 |     })
  647 |   }
  648 | 
  649 |   test('26 — BUG-REG-04: el alta recorre Cuenta → Finca → Identidad y termina con el perfil completo', async ({ page }) => {
  650 |     test.setTimeout(90_000)
  651 |     await paso1Caficultor(page, emailQA('cafl'))
  652 |     // Antes: "Siguiente →" creaba la cuenta y AppONE sacaba al usuario a /caficultor-portal
  653 |     await expect(page.getByText('Paso 2 de 3').first()).toBeVisible({ timeout: 10_000 })
  654 |     await page.waitForTimeout(3000)
  655 |     expect(new URL(page.url()).pathname).toBe('/login')
  656 |     await expect(page.getByText('Paso 2 de 3').first()).toBeVisible()
  657 |     const dni = dniUnico()
  658 |     await pasosFincaIdentidad(page, dni)
  659 |     await page.waitForURL(/\/caficultor-portal/, { timeout: 30_000 })
  660 |     await expect.poll(() => perfilActual(page), { timeout: 15_000 }).toMatchObject({
  661 |       rol: 'seller', dni, region: 'Cajamarca', yape: '+51 999 222 333', onboarding: 'completo',
  662 |     })
  663 |   })
  664 | 
  665 |   test('27 — BUG-REG-04: un seller a medias (sin bloque caficultor) vuelve a completar el alta', async ({ page }) => {
  666 |     test.setTimeout(90_000)
  667 |     await irA(page, '/')
  668 |     // Cuenta + perfil seller SIN bloque caficultor, como dejaba el bug
  669 |     await page.evaluate(async ({ email, pass }) => {
  670 |       const { registrar } = await import(/* @vite-ignore */ '/src/one/authService.ts')
  671 |       await registrar(email, pass, 'QA Seller a medias', 'seller')
  672 |     }, { email: emailQA('medias'), pass: PASS_QA })
  673 |     await irA(page, '/caficultor-portal')
  674 |     await page.waitForURL(/\/login/, { timeout: 15_000 })
  675 |     await expect(page.getByText('Tu finca').first()).toBeVisible({ timeout: 15_000 })
  676 |     await expect(page.getByTestId('onboarding-cerrar-sesion')).toBeVisible()
  677 |     await pasosFincaIdentidad(page, dniUnico())
  678 |     await page.waitForURL(/\/caficultor-portal/, { timeout: 30_000 })
  679 |     await expect.poll(() => perfilActual(page), { timeout: 15_000 }).toMatchObject({ rol: 'seller', onboarding: 'completo' })
  680 |   })
  681 | 
  682 |   test('28 — BUG-REG-05: "Confirmar" distinto de la contraseña no deja avanzar (caficultor)', async ({ page }) => {
  683 |     await paso1Caficultor(page, emailQA('conf'), 'OtraClave99')
  684 |     await expect(page.getByText('Las contraseñas no coinciden.').first()).toBeVisible({ timeout: 5_000 })
  685 |     await expect(page.getByText('Paso 1 de 3').first()).toBeVisible()
  686 |   })
  687 | 
  688 |   test('29 — BUG-REG-05: "Confirmar" distinto de la contraseña no deja avanzar (cliente)', async ({ page }) => {
  689 |     await irA(page, '/login?registro=1')
  690 |     await page.getByRole('button', { name: /Soy Cliente/ }).first().click()
  691 |     await page.getByText('Compra café para tu consumo personal. Solo necesitas tu DNI.').first().click()
  692 |     await page.getByRole('button', { name: /Continuar →/ }).first().click()
  693 |     await vis(page, 'Juan Pérez').fill('QA Confirmar')
  694 |     await vis(page, 'tu@correo.com').fill(emailQA('confcli'))
  695 |     await vis(page, '+51 987 654 321').fill('+51 999 111 223')
  696 |     await vis(page, 'Mínimo 8 caracteres + 1 número').fill(PASS_QA)
  697 |     await vis(page, 'Repite').fill('OtraClave99')
  698 |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  699 |     await expect(page.getByText('Las contraseñas no coinciden.').first()).toBeVisible({ timeout: 5_000 })
  700 |   })
  701 | 
  702 |   test('30 — BUG-REG-06: el caficultor cierra sesión desde el menú ☰ y vuelve como guest', async ({ page }) => {
  703 |     await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)
  704 |     await irA(page, '/caficultor-portal')
  705 |     await abrirMenuHamburguesa(page)
  706 |     const salir = page.getByTestId('menu-cerrar-sesion')
  707 |     await expect(salir).toBeVisible({ timeout: 8_000 })
  708 |     await salir.click()
  709 |     await page.waitForURL(u => new URL(u).pathname === '/', { timeout: 10_000 })   // vuelve al inicio
  710 |     await expect.poll(() => perfilActual(page)).toBeNull()       // sin sesión Auth
  711 |     expect(await page.evaluate(() => sessionStorage.getItem('tw_return_to'))).toBeNull()
  712 |     await irA(page, '/caficultor-portal')
  713 |     await page.waitForURL(/\/login/, { timeout: 10_000 })        // el portal ya no es accesible
  714 |   })
  715 | 
  716 |   test('31 — BUG-REG-06: "Cerrar sesión" visible en el Perfil del portal caficultor', async ({ page }) => {
  717 |     await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)
  718 |     await irA(page, '/caficultor-portal')
```