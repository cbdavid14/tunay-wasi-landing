# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: 27-registro-login-gate.spec.ts >> 27h — ESC-06: Yape restringido por modalidad tributaria >> 42 — ESC-06: COOPERATIVA muestra campo CCI (no campo Yape personal) en paso identidad (/registro-caficultor)
- Location: e2e/27-registro-login-gate.spec.ts:974:3

# Error details

```
Test timeout of 60000ms exceeded.
```

```
Error: locator.fill: Test timeout of 60000ms exceeded.
Call log:
  - waiting for locator('input[placeholder="20XXXXXXXXX"]:visible').first()

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - button "← Volver" [ref=e5] [cursor=pointer]
    - generic [ref=e6]: "|"
    - paragraph [ref=e7]: Tunay · Wasi
  - generic [ref=e8]:
    - generic [ref=e14]:
      - paragraph [ref=e15]: Paso 2 de 3
      - heading "Tu finca" [level=1] [ref=e16]
      - paragraph [ref=e17]: Cuéntanos sobre tu producción. Puedes actualizar esto después.
      - generic [ref=e18]:
        - generic [ref=e19]:
          - generic [ref=e20]:
            - generic [ref=e21]: Región *
            - combobox [ref=e22] [cursor=pointer]:
              - option "Seleccionar..." [selected]
              - option "Cajamarca"
              - option "Amazonas"
              - option "San Martín"
              - option "Cusco"
              - option "Puno"
              - option "Junín"
              - option "Pasco"
              - option "Huánuco"
              - option "Ayacucho"
          - generic [ref=e23]:
            - generic [ref=e24]: Distrito / localidad *
            - textbox "Ej. San Ignacio" [ref=e25]
        - generic [ref=e26]:
          - generic [ref=e27]:
            - generic [ref=e28]: Altitud aprox. (msnm)
            - spinbutton "1800" [ref=e29]
          - generic [ref=e30]:
            - generic [ref=e31]: Kg disponibles ahora
            - spinbutton "100" [ref=e32]
        - generic [ref=e33]:
          - generic [ref=e34]:
            - generic [ref=e35]: Variedad principal *
            - combobox [ref=e36] [cursor=pointer]:
              - option "Seleccionar..." [selected]
              - option "Bourbon"
              - option "Caturra"
              - option "Typica"
              - option "Geisha"
              - option "Catimor"
              - option "Pache"
              - option "Wush Wush"
              - option "Otra"
          - generic [ref=e37]:
            - generic [ref=e38]: Proceso *
            - combobox [ref=e39] [cursor=pointer]:
              - option "Seleccionar..." [selected]
              - option "Natural (seco)"
              - option "Washed (lavado)"
              - option "Honey"
              - option "Anaerobic"
        - generic [ref=e40]:
          - generic [ref=e41]: Modalidad tributaria *
          - generic [ref=e42]:
            - generic [ref=e43] [cursor=pointer]:
              - radio "Solo DNI Persona natural sin negocio. Emite solo Liquidación de Compra. Cobro vía transferencia bancaria." [ref=e44]
              - generic [ref=e45]:
                - paragraph [ref=e46]: Solo DNI
                - paragraph [ref=e47]: Persona natural sin negocio. Emite solo Liquidación de Compra. Cobro vía transferencia bancaria.
            - generic [ref=e48] [cursor=pointer]:
              - radio "RUC propio Emites facturas. Puedes vender todos los tipos." [ref=e49]
              - generic [ref=e50]:
                - paragraph [ref=e51]: RUC propio
                - paragraph [ref=e52]: Emites facturas. Puedes vender todos los tipos.
            - generic [ref=e53] [cursor=pointer]:
              - radio "Cooperativa Tu cooperativa emite los comprobantes por ti." [checked] [active] [ref=e54]
              - generic [ref=e55]:
                - paragraph [ref=e56]: Cooperativa
                - paragraph [ref=e57]: Tu cooperativa emite los comprobantes por ti.
          - paragraph [ref=e58]: Determina qué tipos de café puedes vender y cómo recibirás pagos.
        - generic [ref=e59]:
          - generic [ref=e60]: RUC de tu cooperativa *
          - textbox "20123456789" [ref=e61]
          - paragraph [ref=e62]: RUC 20 de la cooperativa de la que eres socio. Tu cuenta sigue siendo personal (con tu DNI).
      - button "Siguiente →" [ref=e63] [cursor=pointer]
    - generic [ref=e65]:
      - generic [ref=e66]:
        - paragraph [ref=e67]: Para caficultores
        - heading "Tu café, tu precio." [level=2] [ref=e68]: Tu café,tu precio.
        - paragraph [ref=e69]: Conectamos tu lote directamente con cafeterías peruanas que buscan café de especialidad con origen trazado.
      - generic [ref=e70]:
        - paragraph [ref=e71]: Así aparecerás
        - generic [ref=e72]:
          - generic [ref=e73]: 🧑‍🌾
          - generic [ref=e74]:
            - paragraph [ref=e75]: QA ESC-06
            - paragraph [ref=e76]: Región
      - generic [ref=e77]:
        - paragraph [ref=e78]: Lo que obtienes
        - generic [ref=e79]:
          - generic [ref=e80]: 💰
          - generic [ref=e81]:
            - paragraph [ref=e82]: Tú fijas el precio
            - paragraph [ref=e83]: Ingresa tus costos y elige tu margen.
        - generic [ref=e84]:
          - generic [ref=e85]: 🌿
          - generic [ref=e86]:
            - paragraph [ref=e87]: Sin comisión en fase 1
            - paragraph [ref=e88]: Mientras validamos el modelo, el 100% es tuyo.
        - generic [ref=e89]:
          - generic [ref=e90]: 📊
          - generic [ref=e91]:
            - paragraph [ref=e92]: Dashboard de pedidos
            - paragraph [ref=e93]: Gestiona stock, despachos y pagos.
        - generic [ref=e94]:
          - paragraph [ref=e95]: 3 caficultores activos ahora
          - paragraph [ref=e96]: Cajamarca · San Ignacio · Jaén — vendiendo a cafeterías en Lima
```

# Test source

```ts
  817  |     await selects.nth(1).selectOption('Caturra')
  818  |     await selects.nth(2).selectOption('Honey')
  819  |     // RUC inválido (ni 10 ni 20 de prefijo)
  820  |     await campoRuc.fill('30123456789')
  821  |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  822  |     // No debe avanzar — debe mostrar error de RUC
  823  |     const body = await page.locator('body').textContent()
  824  |     expect(body).toMatch(/debe empezar con|RUC|inválido/i)
  825  |     // Sigue en paso finca
  826  |     await expect(page.getByText(/Paso 2 de 3|Tu finca/).first()).toBeVisible()
  827  |   })
  828  | 
  829  |   test('35 — GAP-19: caficultor COOPERATIVA solo acepta RUC prefijo 20 y rechaza prefijo 10', async ({ page }) => {
  830  |     await llegar_paso_finca(page)
  831  |     // Seleccionar Cooperativa
  832  |     await page.getByText('Cooperativa', { exact: true }).click()
  833  |     // El campo RUC debe aparecer con placeholder 20XXXXXXXXX
  834  |     const campoRuc = page.locator('input[placeholder="20XXXXXXXXX"]').first()
  835  |     await expect(campoRuc).toBeVisible({ timeout: 5_000 })
  836  |     // Rellenar campos mínimos de finca
  837  |     const selects = page.locator('select:visible')
  838  |     await selects.nth(0).selectOption('Cajamarca')
  839  |     await vis(page, 'Ej. San Ignacio').fill('San Ignacio')
  840  |     await selects.nth(1).selectOption('Caturra')
  841  |     await selects.nth(2).selectOption('Honey')
  842  |     // RUC con prefijo 10 (persona natural) — no válido para cooperativa
  843  |     await campoRuc.fill(rucConDigito('1012345678'))
  844  |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  845  |     const body = await page.locator('body').textContent()
  846  |     expect(body).toMatch(/debe empezar con 20|RUC.*cooperativa|cooperativa.*RUC/i)
  847  |     // Sigue en paso finca
  848  |     await expect(page.getByText(/Paso 2 de 3|Tu finca/).first()).toBeVisible()
  849  |   })
  850  | 
  851  |   // ── GAP-21 · Texto KYC correcto ───────────────────────────────────────────────
  852  | 
  853  |   test('36 — GAP-21: el paso identidad muestra "Verificación manual" y "24" horas', async ({ page }) => {
  854  |     await llegar_paso_identidad(page)
  855  |     const body = await page.locator('body').textContent()
  856  |     // Debe mencionar verificación manual y plazo de 24 horas
  857  |     expect(body).toMatch(/verificaci[oó]n manual/i)
  858  |     expect(body).toMatch(/24/)
  859  |     // No debe mencionar verificación automática ni IA
  860  |     expect(body).not.toMatch(/verificaci[oó]n autom[aá]tica/i)
  861  |     expect(body).not.toMatch(/inteligencia artificial|\bIA\b/i)
  862  |   })
  863  | 
  864  |   // ── GAP-22 · WhatsApp y Yape separados ───────────────────────────────────────
  865  | 
  866  |   test('37 — GAP-22: el Paso 1 tiene campo WhatsApp separado; Yape aparece en el Paso 3', async ({ page }) => {
  867  |     await llegar_paso1_caficultor(page)
  868  |     // Paso 1: debe tener una label "WhatsApp"
  869  |     const bodyPaso1 = await page.locator('body').textContent()
  870  |     expect(bodyPaso1).toMatch(/WhatsApp/i)
  871  |     // Paso 1: NO debe tener una label "Yape"
  872  |     expect(bodyPaso1).not.toMatch(/\bYape\b/i)
  873  |     // Avanzar al paso 3 (identidad) para verificar que Yape sí está ahí
  874  |     await vis(page, 'María Quispe Condori').fill('QA GAP22')
  875  |     await vis(page, '+51 987 654 321').fill('+51 999 555 666')
  876  |     await vis(page, 'tu@correo.com').fill(emailG('gap22'))
  877  |     await vis(page, 'Mín. 8 chars + 1 núm').fill(PASS_G)
  878  |     await vis(page, 'Repite').fill(PASS_G)
  879  |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  880  |     await expect(page.getByText(/Paso 2 de 3|Tu finca/).first()).toBeVisible({ timeout: 15_000 })
  881  |     const selects = page.locator('select:visible')
  882  |     await selects.nth(0).selectOption('Cajamarca')
  883  |     await vis(page, 'Ej. San Ignacio').fill('San Ignacio')
  884  |     await selects.nth(1).selectOption('Caturra')
  885  |     await selects.nth(2).selectOption('Honey')
  886  |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  887  |     await expect(page.getByText('Verifica tu identidad').first()).toBeVisible({ timeout: 10_000 })
  888  |     // Paso 3: debe tener label "Yape"
  889  |     const bodyPaso3 = await page.locator('body').textContent()
  890  |     expect(bodyPaso3).toMatch(/\bYape\b/i)
  891  |     // Paso 3: no debe duplicar WhatsApp (ya se recogió en paso 1)
  892  |     expect(bodyPaso3).not.toMatch(/WhatsApp/i)
  893  |   })
  894  | 
  895  |   // ── GAP-13 · Fotos KYC funcionales ───────────────────────────────────────────
  896  | 
  897  |   test('38 — GAP-13: el paso identidad tiene input[type=file] para foto DNI con accept="image/*"', async ({ page }) => {
  898  |     await llegar_paso_identidad(page)
  899  |     // Puede haber dos file inputs; el primero corresponde a la foto frontal del DNI
  900  |     const fileInputs = page.locator('input[type="file"]')
  901  |     await expect(fileInputs.first()).toHaveCount(1)
  902  |     // Verificar atributo accept
  903  |     const accept = await fileInputs.first().getAttribute('accept')
  904  |     expect(accept).toMatch(/image\/\*/)
  905  |   })
  906  | 
  907  |   test('39 — GAP-13: el paso identidad tiene input[type=file] para selfie con accept="image/*"', async ({ page }) => {
  908  |     await llegar_paso_identidad(page)
  909  |     const fileInputs = page.locator('input[type="file"]')
  910  |     // Debe haber exactamente 2 inputs file: DNI y selfie
  911  |     await expect(fileInputs).toHaveCount(2)
  912  |     // Ambos deben aceptar imágenes
  913  |     const acceptSelfie = await fileInputs.nth(1).getAttribute('accept')
  914  |     expect(acceptSelfie).toMatch(/image\/\*/)
  915  |   })
  916  | 
> 917  |   test('40 — GAP-13: intentar avanzar sin foto DNI muestra error descriptivo', async ({ page }) => {
       |                                       ^ Error: locator.fill: Test timeout of 60000ms exceeded.
  918  |     await llegar_paso_identidad(page)
  919  |     // Rellenar DNI pero NO subir fotos
  920  |     await vis(page, '12345678').fill('12345678')
  921  |     await page.getByRole('button', { name: /Crear cuenta →/ }).first().click()
  922  |     await page.waitForTimeout(500)
  923  |     const body = await page.locator('body').textContent()
  924  |     // Debe mostrar un error que mencione la foto del DNI
  925  |     expect(body).toMatch(/foto.*DNI|DNI.*foto|adjunta.*DNI|foto frontal/i)
  926  |     // No debe haber avanzado (sigue en paso identidad)
  927  |     await expect(page.getByText('Verifica tu identidad').first()).toBeVisible()
  928  |   })
  929  | })
  930  | 
  931  | // ── 27h — ESC-06: Yape restringido por modalidad tributaria (TRIB-06) ───────────
  932  | // ESC-06: SOLO_DNI → descripción NO menciona Yape/Plin como método principal de cobro.
  933  | //         COOPERATIVA → campo cobro en registro es CCI de la cooperativa, no Yape personal.
  934  | //         RUC_PROPIO → muestra campo Yape (con eventual aviso Yape Business).
  935  | // Los tests 41-43 usan /registro-caficultor (Paso 2 → Paso 3) o /login?registro=1 (AuthScreen).
  936  | // Los tests 44-45 (portal, tab Cobros) requieren auth real con perfiles de cada modalidad
  937  | // sembrados en Firestore; como ese seed no existe en el entorno E2E, se marcan test.skip
  938  | // con comentario explicativo.
  939  | test.describe('27h — ESC-06: Yape restringido por modalidad tributaria', () => {
  940  | 
  941  |   const PASS_H = 'Tunay2026!'
  942  |   const emailH = (tag: string) => `qa+h-${tag}-${Date.now()}@tunaywasi.qa`
  943  |   const vis = (page: Page, ph: string) => page.locator(`input[placeholder="${ph}"]:visible`).first()
  944  | 
  945  |   /**
  946  |    * Navega a /registro-caficultor y completa el Paso 1 (cuenta).
  947  |    * Deja al usuario en el formulario del Paso 1 justo antes de hacer clic en "Siguiente →".
  948  |    */
  949  |   async function llegar_paso1_regcaf(page: Page, email: string) {
  950  |     await irA(page, '/registro-caficultor')
  951  |     await page.getByPlaceholder('María Quispe Condori').fill('QA ESC-06')
  952  |     await page.getByPlaceholder('+51 987 654 321').fill('+51 999 100 200')
  953  |     await page.getByPlaceholder('tu@correo.com').fill(email)
  954  |     await page.getByPlaceholder('Mínimo 8 caracteres + 1 número').fill(PASS_H)
  955  |     await page.getByPlaceholder('Repite').fill(PASS_H)
  956  |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  957  |     // El Paso 2 (finca) debe cargarse
  958  |     await expect(page.getByText(/Paso 2 de 3|Tu finca/).first()).toBeVisible({ timeout: 15_000 })
  959  |   }
  960  | 
  961  |   /**
  962  |    * Rellena los campos mínimos del Paso 2 (finca) con la modalidad indicada
  963  |    * y avanza al Paso 3 (identidad).
  964  |    */
  965  |   async function llegar_paso3_regcaf(page: Page, modalidad: 'SOLO_DNI' | 'RUC_PROPIO' | 'COOPERATIVA', email: string) {
  966  |     await llegar_paso1_regcaf(page, email)
  967  |     // Seleccionar modalidad si no es la de por defecto (SOLO_DNI)
  968  |     if (modalidad !== 'SOLO_DNI') {
  969  |       const textoBoton = modalidad === 'RUC_PROPIO' ? 'RUC propio' : 'Cooperativa'
  970  |       await page.getByText(textoBoton, { exact: true }).click()
  971  |       // Rellenar RUC requerido para modalidades no-SOLO_DNI
  972  |       const placeholderRuc = modalidad === 'COOPERATIVA' ? '20XXXXXXXXX' : '10XXXXXXXXX o 20XXXXXXXXX'
  973  |       // Usar un RUC válido para cada modalidad
  974  |       const ruc = modalidad === 'COOPERATIVA'
  975  |         ? rucConDigito('2099' + String(Date.now() % 1_000_000).padStart(6, '0'))
  976  |         : rucConDigito('1012345678')
  977  |       await vis(page, placeholderRuc).fill(ruc)
  978  |     }
  979  |     // Rellenar región, distrito, variedad, proceso
  980  |     const selects = page.locator('select:visible')
  981  |     await selects.nth(0).selectOption('Cajamarca')
  982  |     await vis(page, 'Ej. San Ignacio').fill('San Ignacio')
  983  |     await selects.nth(1).selectOption('Caturra')
  984  |     await selects.nth(2).selectOption('Honey')
  985  |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  986  |     await expect(page.getByText('Verifica tu identidad').first()).toBeVisible({ timeout: 10_000 })
  987  |   }
  988  | 
  989  |   // ── Test 41 ───────────────────────────────────────────────────────────────────
  990  | 
  991  |   test('41 — ESC-06: descripción SOLO_DNI NO menciona "Yape/Plin" como método de cobro (AuthScreen)', async ({ page }) => {
  992  |     // Navegar al AuthScreen y llegar al paso de finca donde se ve la modalidad tributaria
  993  |     await irA(page, '/login?registro=1')
  994  |     await page.getByRole('button', { name: /Soy Caficultor/ }).first().click()
  995  |     await expect(page.getByText('Paso 1 de 3').first()).toBeVisible({ timeout: 10_000 })
  996  |     // Rellenar Paso 1 y avanzar al Paso 2 donde se muestra la modalidad tributaria
  997  |     await vis(page, 'María Quispe Condori').fill('QA ESC-06 Test41')
  998  |     await vis(page, '+51 987 654 321').fill('+51 999 410 000')
  999  |     await vis(page, 'tu@correo.com').fill(emailH('t41'))
  1000 |     await vis(page, 'Mín. 8 chars + 1 núm').fill(PASS_H)
  1001 |     await vis(page, 'Repite').fill(PASS_H)
  1002 |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  1003 |     await expect(page.getByText(/Paso 2 de 3|Tu finca/).first()).toBeVisible({ timeout: 15_000 })
  1004 |     // La descripción de SOLO_DNI no debe mencionar "Yape/Plin" como método de cobro principal.
  1005 |     // ESC-06: cobro vía Yape/Plin es exclusivo de RUC_PROPIO; SOLO_DNI usa transferencia bancaria.
  1006 |     const bodyPaso2 = await page.locator('body').textContent()
  1007 |     // La opción SOLO_DNI debe estar visible (es la seleccionada por defecto)
  1008 |     expect(bodyPaso2).toMatch(/Solo DNI|SOLO_DNI|modalidad tributaria/i)
  1009 |     // La descripción de SOLO_DNI no debe decir que se cobra con Yape/Plin
  1010 |     // (puede mencionar Yape en otros contextos, pero NO en la descripción de esta opción)
  1011 |     // Verificar que la card/opción de Solo DNI no tiene "Yape/Plin" en su texto de descripción
  1012 |     const textoOpcionSoloDni = await page.locator('[data-testid="opt-SOLO_DNI"], [class*="opt"]:has-text("Solo DNI")')
  1013 |       .or(page.locator('div').filter({ hasText: /^Solo DNI/ }).filter({ hasText: /Solo puedes|Persona natural|liquidación/i }))
  1014 |       .first()
  1015 |       .textContent()
  1016 |       .catch(() => null)
  1017 |     if (textoOpcionSoloDni !== null) {
```