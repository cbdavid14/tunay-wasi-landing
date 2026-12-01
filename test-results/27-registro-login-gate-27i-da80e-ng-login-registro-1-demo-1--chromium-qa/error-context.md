# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: 27-registro-login-gate.spec.ts >> 27i — F-01 formulario Persona único (GAP-F01-17) >> 48 — Con ?demo=1 no se muestra el onboarding (/login?registro=1&demo=1)
- Location: e2e/27-registro-login-gate.spec.ts:1159:5

# Error details

```
Error: expect(received).not.toMatch(expected)

Expected pattern: not /^\/(login|registro)/
Received string:      "/login"

Call Log:
- Timeout 10000ms exceeded while waiting on the predicate
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - generic [ref=e5]:
    - generic [ref=e6]: ☕
    - heading "Café peruano de origen." [level=1] [ref=e7]
    - paragraph [ref=e8]: Compra directamente al caficultor. Trazabilidad completa, escrow seguro y facturación automática.
    - generic [ref=e9]:
      - generic [ref=e10]:
        - generic [ref=e11]: 🌱
        - generic [ref=e12]:
          - generic [ref=e13]: Trazabilidad completa
          - generic [ref=e14]: Finca · variedad · cosecha · altitud.
      - generic [ref=e15]:
        - generic [ref=e16]: 🔒
        - generic [ref=e17]:
          - generic [ref=e18]: Escrow seguro
          - generic [ref=e19]: Tu pago liberado solo tras confirmar entrega.
      - generic [ref=e20]:
        - generic [ref=e21]: 🧾
        - generic [ref=e22]:
          - generic [ref=e23]: Facturación automática
          - generic [ref=e24]: Boleta o factura según tu tipo de cuenta.
      - generic [ref=e25]:
        - generic [ref=e26]: ☕
        - generic [ref=e27]:
          - generic [ref=e28]: Café de especialidad
          - generic [ref=e29]: Café verde, tostado y molido.
  - generic [ref=e31]:
    - generic [ref=e32]:
      - generic [ref=e33]: Tunay · Wasi
      - generic [ref=e34]: Café de origen, directo al comprador
    - button "Continuar con Google" [ref=e35] [cursor=pointer]
    - generic [ref=e41]: O
    - button "📧 Continuar con Email" [ref=e45] [cursor=pointer]
    - paragraph [ref=e46]:
      - text: ¿No tienes cuenta?
      - button "Registrarse" [ref=e47] [cursor=pointer]
    - paragraph [ref=e48]: Al continuar aceptas los términos de uso y la política de privacidad de TunayWasi
```

# Test source

```ts
  1061 |   // ── Test 43 ───────────────────────────────────────────────────────────────────
  1062 | 
  1063 |   test('43 — ESC-06: COOPERATIVA — el campo CCI es obligatorio (error al intentar crear cuenta sin él)', async ({ page }) => {
  1064 |     // Llegar al Paso 3 de /registro-caficultor con modalidad COOPERATIVA
  1065 |     await llegar_paso3_regcaf(page, 'COOPERATIVA', emailH('t43'))
  1066 |     // Rellenar DNI y subir fotos KYC (obligatorios) pero NO el campo CCI
  1067 |     await vis(page, '12345678').fill('43214321')
  1068 |     const files = page.locator('input[type=file]')
  1069 |     await files.nth(0).setInputFiles(PNG_1X1)
  1070 |     await files.nth(1).setInputFiles(PNG_1X1)
  1071 |     // Si hay un campo Yape visible, dejarlo vacío también (el test verifica que CCI bloquea el avance)
  1072 |     // Intentar crear la cuenta sin CCI
  1073 |     await page.getByRole('button', { name: /Crear cuenta →/ }).first().click()
  1074 |     await page.waitForTimeout(600)
  1075 |     const body = await page.locator('body').textContent()
  1076 |     // Debe mostrar error que mencione CCI o cooperativa para cobro
  1077 |     expect(body).toMatch(/CCI.*cooperativa|cooperativa.*CCI|Ingresa el CCI|cuenta interbancaria|CCI.*pagos/i)
  1078 |     // No debe haber avanzado a la pantalla de bienvenida o portal
  1079 |     expect(page.url()).not.toMatch(/caficultor-portal|bienvenid/i)
  1080 |     // Sigue en paso identidad
  1081 |     await expect(page.getByText('Verifica tu identidad').first()).toBeVisible()
  1082 |   })
  1083 | 
  1084 |   // ── Test 44 ───────────────────────────────────────────────────────────────────
  1085 | 
  1086 |   test.skip('44 — ESC-06: caficultor COOPERATIVA — tab Cobros oculta "Número Yape" y muestra "CCI Cooperativa"', async ({ page }) => {
  1087 |     // SKIP: Este test requiere un usuario caficultor con modalidad COOPERATIVA autenticado
  1088 |     // en Firestore. No existe un seed QA para ese perfil en este entorno E2E.
  1089 |     //
  1090 |     // Para ejecutar manualmente:
  1091 |     //   1. Registrar un caficultor con modalidad COOPERATIVA en /registro-caficultor
  1092 |     //   2. Añadir sus credenciales a USERS en e2e/helpers.ts (ej: USERS.caficultor_coop)
  1093 |     //   3. Reemplazar test.skip por el flujo de loginEmail + navegación al portal:
  1094 |     //
  1095 |     //   await loginEmail(page, USERS.caficultor_coop.email, USERS.caficultor_coop.password)
  1096 |     //   await irA(page, '/caficultor-portal')
  1097 |     //   await esperarCarga(page)
  1098 |     //   // Navegar al tab Configuración → subtab Cobros
  1099 |     //   await page.getByRole('button', { name: /⚙️.*Configuración|Configuración/i }).first().click()
  1100 |     //   await page.getByRole('button', { name: /💳.*Cobros|Cobros/i }).first().click()
  1101 |     //   await page.waitForTimeout(500)
  1102 |     //   const body = await page.locator('body').textContent()
  1103 |     //   // COOPERATIVA: NO debe mostrar "Número Yape" como campo de cobro propio
  1104 |     //   expect(body).not.toMatch(/Número Yape/i)
  1105 |     //   // COOPERATIVA: SÍ debe mostrar "CCI Cooperativa" o "CCI de la cooperativa"
  1106 |     //   expect(body).toMatch(/CCI.*cooperativa|cooperativa.*CCI|CCI Cooperativa/i)
  1107 |     //
  1108 |     // Criterio ESC-06: socios de cooperativa no usan Yape personal; el cobro es vía CCI cooperativa.
  1109 |   })
  1110 | 
  1111 |   // ── Test 45 ───────────────────────────────────────────────────────────────────
  1112 | 
  1113 |   test.skip('45 — ESC-06: caficultor RUC_PROPIO — tab Cobros muestra campo Yape (Yape Business)', async ({ page }) => {
  1114 |     // SKIP: Este test requiere un usuario caficultor con modalidad RUC_PROPIO autenticado
  1115 |     // en Firestore. No existe un seed QA para ese perfil en este entorno E2E.
  1116 |     // El caficultor de USERS.caficultor tiene modalidad indeterminada (campo no sembrado).
  1117 |     //
  1118 |     // Para ejecutar manualmente:
  1119 |     //   1. Registrar un caficultor con modalidad RUC_PROPIO en /registro-caficultor
  1120 |     //   2. Añadir sus credenciales a USERS en e2e/helpers.ts (ej: USERS.caficultor_ruc)
  1121 |     //   3. Reemplazar test.skip por el flujo de loginEmail + navegación al portal:
  1122 |     //
  1123 |     //   await loginEmail(page, USERS.caficultor_ruc.email, USERS.caficultor_ruc.password)
  1124 |     //   await irA(page, '/caficultor-portal')
  1125 |     //   await esperarCarga(page)
  1126 |     //   // Navegar al tab Configuración → subtab Cobros
  1127 |     //   await page.getByRole('button', { name: /⚙️.*Configuración|Configuración/i }).first().click()
  1128 |     //   await page.getByRole('button', { name: /💳.*Cobros|Cobros/i }).first().click()
  1129 |     //   await page.waitForTimeout(500)
  1130 |     //   const body = await page.locator('body').textContent()
  1131 |     //   // RUC_PROPIO: SÍ debe mostrar el campo "Número Yape"
  1132 |     //   expect(body).toMatch(/Número Yape/i)
  1133 |     //   // RUC_PROPIO: el aviso puede mencionar "Yape Business" o no (es opcional por ahora)
  1134 |     //   // expect(body).toMatch(/Yape Business/i)
  1135 |     //
  1136 |     // Criterio ESC-06: RUC_PROPIO puede cobrar con Yape (Yape Business para personas jurídicas).
  1137 |   })
  1138 | })
  1139 | 
  1140 | // ── 27i — F-01 iteración #18: formulario Persona único, Google y modo demo ───
  1141 | test.describe('27i — F-01 formulario Persona único (GAP-F01-17)', () => {
  1142 |   const campo = (page: Page, ph: string) => page.locator(`input[placeholder="${ph}"]:visible`).first()
  1143 | 
  1144 |   test('44 — /registro (P3) abre "Paso 1 · Tu cuenta" con teléfono y Google', async ({ page }) => {
  1145 |     await irA(page, '/registro')
  1146 |     await expect(page.getByText('Paso 1 · Tu cuenta').first()).toBeVisible({ timeout: 10_000 })
  1147 |     for (const ph of ['Juan Pérez', 'tu@correo.com', '+51 987 654 321', 'Mínimo 8 caracteres + 1 número', 'Repite'])
  1148 |       await expect(campo(page, ph)).toBeEditable()
  1149 |     await expect(page.getByRole('button', { name: 'o continúa con Google' })).toBeVisible()
  1150 |   })
  1151 | 
  1152 |   test('45 — Sin teléfono no se pasa del paso 1 (D-15-03)', async ({ page }) => {
  1153 |     await irA(page, '/registro')
  1154 |     await campo(page, 'Juan Pérez').fill('QA Sin Telefono')
  1155 |     await campo(page, 'tu@correo.com').fill(emailQA('sintel'))
  1156 |     await campo(page, 'Mínimo 8 caracteres + 1 número').fill(PASS_QA)
  1157 |     await campo(page, 'Repite').fill(PASS_QA)
  1158 |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  1159 |     await expect(page.getByText('Ingresa tu teléfono.').first()).toBeVisible()
  1160 |   })
> 1161 | 
       |                                                                                      ^ Error: expect(received).not.toMatch(expected)
  1162 |   test('46 — Alta por /registro guarda teléfono, DNI y dirección, y muestra "¡Bienvenido/a!"', async ({ page }) => {
  1163 |     test.setTimeout(90_000)
  1164 |     const dni = dniUnico()
  1165 |     await irA(page, '/registro')
  1166 |     await campo(page, 'Juan Pérez').fill('QA Persona P3')
  1167 |     await campo(page, 'tu@correo.com').fill(emailQA('p3'))
  1168 |     await campo(page, '+51 987 654 321').fill('+51 999 111 333')
  1169 |     await campo(page, 'Mínimo 8 caracteres + 1 número').fill(PASS_QA)
  1170 |     await campo(page, 'Repite').fill(PASS_QA)
  1171 |     await page.getByRole('button', { name: /Siguiente →/ }).first().click()
  1172 |     await expect(page.getByText('Paso 2 · Verificación').first()).toBeVisible()
  1173 |     await campo(page, '12345678').fill(dni)
  1174 |     await campo(page, 'Jr. Lima 123, Miraflores').fill('Av. QA 456, Lima')
  1175 |     await page.getByRole('button', { name: /Crear cuenta →/ }).first().click()
  1176 |     await expect(page.getByTestId('onboarding-bienvenida')).toBeVisible({ timeout: 30_000 })
  1177 |     const perfil = await page.evaluate(async () => {
  1178 |       const src = await (await fetch('/src/one/authService.ts')).text()
  1179 |       const url = src.match(/from\s+["']([^"']*firebase_firestore[^"']*)["']/)![1]
  1180 |       const fs = await import(/* @vite-ignore */ url)
  1181 |       const { auth, db } = await import(/* @vite-ignore */ '/src/shared/firebase.ts')
  1182 |       return (await fs.getDoc(fs.doc(db, 'one_usuarios', auth.currentUser!.uid))).data()
  1183 |     })
  1184 |     expect(perfil?.rol).toBe('buyer_b2c')
  1185 |     expect(perfil?.telefono).toBe('+51 999 111 333')
  1186 |     expect(perfil?.consumidor?.dni).toBe(dni)
  1187 |     expect(perfil?.consumidor?.dirEntrega).toBe('Av. QA 456, Lima')
  1188 |   })
  1189 | 
  1190 |   test('47 — Google nuevo pasa siempre por "¿Cómo quieres registrarte?"', async ({ page }) => {
  1191 |     await irA(page, '/login?registro=1')
  1192 |     const correo = emailQA('googletipo')
  1193 |     await page.evaluate(async ({ correo, pass }) => {
  1194 |       const src = await (await fetch('/src/one/authService.ts')).text()
  1195 |       const authUrl = src.match(/from\s+["']([^"']*firebase_auth[^"']*)["']/)![1]
  1196 |       const fa = await import(/* @vite-ignore */ authUrl)
  1197 |       const { auth } = await import(/* @vite-ignore */ '/src/shared/firebase.ts')
  1198 |       const cred = await fa.createUserWithEmailAndPassword(auth, correo, pass)
  1199 |       sessionStorage.setItem('one_google_pending_registro', JSON.stringify({ uid: cred.user.uid, nombre: 'QA Google', email: correo }))
  1200 |     }, { correo, pass: PASS_QA })
  1201 |     await page.reload()
  1202 |     await esperarCarga(page)
  1203 |     await page.getByRole('button', { name: /Soy Cliente/ }).first().click()
  1204 |     await expect(page.getByText('¿Cómo quieres registrarte?').first()).toBeVisible({ timeout: 10_000 })
  1205 |     await page.getByText('Compra café para tu consumo personal. Solo necesitas tu DNI.').first().click()
  1206 |     await page.getByRole('button', { name: /Continuar →/ }).first().click()
  1207 |     await expect(campo(page, 'tu@correo.com')).toHaveValue(correo)
  1208 |     await expect(campo(page, 'tu@correo.com')).not.toBeEditable()
  1209 |     await expect(campo(page, '+51 987 654 321')).toBeEditable()
  1210 |     await expect(page.locator('input[type=password]:visible')).toHaveCount(0)
  1211 |     await page.evaluate(async () => {
  1212 |       const { auth } = await import(/* @vite-ignore */ '/src/shared/firebase.ts')
  1213 |       await auth.currentUser?.delete()
  1214 |       sessionStorage.removeItem('one_google_pending_registro')
  1215 |     })
  1216 |   })
  1217 | 
  1218 |   for (const ruta of ['/login?demo=1', '/login?registro=1&demo=1', '/registro?demo=1']) {
  1219 |     test(`48 — Con ?demo=1 no se muestra el onboarding (${ruta})`, async ({ page }) => {
  1220 |       await irA(page, ruta)
  1221 |       await expect.poll(() => new URL(page.url()).pathname, { timeout: 10_000 }).not.toMatch(/^\/(login|registro)/)
  1222 |       await expect(page.getByText(/¿Cómo usarás TunayWasi\?|Paso 1 · Tu cuenta/)).toHaveCount(0)
  1223 |     })
  1224 |   }
  1225 | })
  1226 | 
```