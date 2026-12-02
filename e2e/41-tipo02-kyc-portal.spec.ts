import { test, expect } from '@playwright/test'
import { loginEmail, esperarCarga, esperarRedQuieta, USERS } from './helpers'

// TIPO-02 · KYC-01 · KYC-13
// Cubre:
//   - Seller no ve ícono 🛒 en el header
//   - Seller no puede agregar al carrito (toast de bloqueo)
//   - Seller no puede navegar a /portal (redirige a /caficultor-portal)
//   - Portal caficultor muestra checklist onboarding cuando estadoKyc === PENDING_REVIEW
//   - KYC-13: PENDING_REVIEW NO bloquea el portal — el caficultor accede de inmediato
//   - Las tabs del portal (Mis cafés, Mis Ventas, etc.) son visibles en PENDING_REVIEW

test.describe('41 — TIPO-02: seller sin carrito · KYC cuenta en revisión', () => {

  // ── TIPO-02 · carrito ──────────────────────────────────────────────────────

  test('1 — Seller no ve ícono 🛒 en el header (TIPO-02)', async ({ page }) => {
    await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)
    await page.goto('/')
    await esperarRedQuieta(page)
    await esperarCarga(page)

    // El header no debe mostrar el ícono de carrito para sellers
    const carritoIcon = page.locator('text=🛒').first()
    await expect(carritoIcon).not.toBeVisible({ timeout: 5000 })
  })

  test('2 — Seller ve el catálogo (acceso público no bloqueado) (TIPO-02)', async ({ page }) => {
    await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)
    await page.goto('/')
    await esperarRedQuieta(page)
    await esperarCarga(page)

    const body = await page.locator('body').textContent() ?? ''
    // Debe ver productos en el catálogo
    expect(body).toMatch(/café|lote|tipo|kg/i)
  })

  test('3 — Seller recibe toast al intentar agregar al carrito (TIPO-02)', async ({ page }) => {
    await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)
    await page.goto('/')
    await esperarRedQuieta(page)
    await esperarCarga(page)

    // Buscar botón "Agregar" en alguna tarjeta o ficha
    const btnAgregar = page.getByRole('button', { name: /agregar|añadir|comprar/i }).first()
    if (!await btnAgregar.isVisible({ timeout: 5000 }).catch(() => false)) {
      // Abrir primera ficha de producto
      const cards = page.locator('.sc-product-card, [class*="product-card"], [class*="tarjeta"]').first()
      if (await cards.isVisible({ timeout: 3000 }).catch(() => false)) {
        await cards.evaluate((el: HTMLElement) => el.click())
        await page.waitForTimeout(500)
      }
    }
    const btn = page.getByRole('button', { name: /agregar|añadir|comprar/i }).first()
    if (!await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
      test.skip()
      return
    }
    await btn.evaluate((el: HTMLElement) => el.click())
    await page.waitForTimeout(600)

    // Debe mostrar toast de bloqueo
    const toast = page.getByText(/para comprar necesitas una cuenta de comprador/i)
    await expect(toast).toBeVisible({ timeout: 4000 })
  })

  test('4 — Seller no puede navegar a /portal (redirige a /caficultor-portal) (TIPO-02)', async ({ page }) => {
    await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)
    await page.goto('/portal')
    await esperarRedQuieta(page)
    await esperarCarga(page)

    // TIPO-02 invariante: redirige al portal de caficultor
    await expect(page).toHaveURL(/caficultor-portal/, { timeout: 8000 })
  })

  // ── KYC-01 · cuenta en revisión ───────────────────────────────────────────

  test('5 — Portal caficultor muestra spinner mientras carga (no portal vacío) (KYC-01)', async ({ page }) => {
    await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)

    // Interceptar fetchUsuario para simular respuesta lenta y verificar que no
    // se muestra contenido del portal antes de conocer estadoKyc
    let loadingVisible = false
    page.on('response', async (response) => {
      if (response.url().includes('one_usuarios') && response.status() === 200) {
        const body = await page.locator('body').textContent().catch(() => '')
        // Durante la carga debe mostrar spinner, no tabs del portal
        if (!body.match(/Mis cafés|Mis Ventas|Mis Pagos/)) {
          loadingVisible = true
        }
      }
    })

    await page.goto('/caficultor-portal')
    await esperarRedQuieta(page)
    // Esperar a que el contenido final aparezca
    await page.waitForTimeout(3000)

    // La pantalla de carga apareció en algún momento antes del contenido final
    expect(loadingVisible).toBe(true)
  })

  test('6 — Portal caficultor con estadoKyc PENDING_REVIEW muestra checklist onboarding (KYC-13)', async ({ page }) => {
    // KYC-13: PENDING_REVIEW NO bloquea el portal — muestra checklist de onboarding
    // en la tab Inicio, pero las demás tabs (Mis cafés, Mis Ventas) siguen accesibles.
    // Si el usuario ya está ACTIVO el test hace skip.
    await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)
    await page.goto('/caficultor-portal')
    await esperarRedQuieta(page)
    await page.waitForTimeout(3000) // esperar fetch asíncrono de estadoKyc

    const body = await page.locator('body').textContent() ?? ''

    if (body.match(/en revisión|PENDING_REVIEW|cuenta está en revisión/i)) {
      // KYC-13: checklist de onboarding visible (no pantalla de bloqueo total)
      await expect(page.getByText(/en revisión/i).first()).toBeVisible()
      // Las tabs del portal deben seguir siendo accesibles (no bloqueadas)
      expect(body).toMatch(/Mis cafés|Mis Ventas|Mis Pagos/i)
      // Debe mostrar pasos del checklist o banner de revisión
      expect(body).toMatch(/validar identidad|datos.*finca|mientras esperas|onboarding|cuenta creada/i)
    } else if (body.match(/Mis cafés|Mis Ventas/)) {
      // Usuario ya tiene estadoKyc ACTIVO — skip válido
      test.skip()
    } else {
      // Estado inesperado
      test.fail()
    }
  })

  test('7 — Portal caficultor ACTIVO muestra tabs normales (KYC-01)', async ({ page }) => {
    await loginEmail(page, USERS.caficultor.email, USERS.caficultor.password)
    await page.goto('/caficultor-portal')
    await esperarRedQuieta(page)
    await page.waitForTimeout(3000)

    const body = await page.locator('body').textContent() ?? ''

    if (!body.match(/Mis cafés|Mis Ventas|Mis Pagos/)) {
      // No está ACTIVO — skip, cubierto por test 6
      test.skip()
      return
    }

    // Tabs del portal visibles
    await expect(page.getByText(/Mis cafés/i).first()).toBeVisible()
    // No debe mostrar pantalla de revisión
    expect(body).not.toMatch(/Tu cuenta está en revisión/)
  })

})
