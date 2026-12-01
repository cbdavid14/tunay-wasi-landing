# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: 27-registro-login-gate.spec.ts >> 27i — F-01 formulario Persona único (GAP-F01-17) >> 46 — Alta por /registro guarda teléfono, DNI y dirección, y muestra "¡Bienvenido/a!"
- Location: e2e/27-registro-login-gate.spec.ts:1102:3

# Error details

```
Error: page.evaluate: TypeError: Cannot read properties of null (reading '1')
    at eval (eval at evaluate (:370:30), <anonymous>:3:79)
    at async <anonymous>:381:23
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
    - generic [ref=e32]: ✓
    - paragraph [ref=e33]: Comprador · Boleta electrónica
    - heading "¡Bienvenido/a!" [level=2] [ref=e34]
    - paragraph [ref=e35]: Tu cuenta está lista para comprar.
    - paragraph [ref=e36]:
      - text: 📬 Te enviamos un email para verificar tu correo (
      - strong [ref=e37]: qa+p3-1795811695520@tunaywasi.qa
      - text: ). Puedes hacerlo más tarde.
    - button "Ver cafés →" [ref=e38] [cursor=pointer]
    - button "Reenviar email de verificación" [ref=e39] [cursor=pointer]
```