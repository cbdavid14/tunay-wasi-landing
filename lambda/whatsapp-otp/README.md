# Lambda whatsapp-otp

Login y registro por WhatsApp (código `CAFE-XXXXXXXX`).

## Plantilla del código (necesaria para usuarios nuevos)

Meta solo permite texto libre dentro de las 24 h después de que la persona escribe al número.
A un usuario nuevo el código le llega solo con una plantilla de **autenticación**:

1. WhatsApp Manager → Plantillas de mensajes → Crear plantilla → categoría **Autenticación**.
2. Tipo de entrega del código: **Copiar código**. Idioma: Español (`es`).
3. Nombre, por ejemplo `codigo_tunaywasi`. Esperar la aprobación de Meta.
4. Desplegar con `WHATSAPP_OTP_TEMPLATE=codigo_tunaywasi` (y `WHATSAPP_OTP_IDIOMA` si no es `es`).

Meta cobra cada mensaje de autenticación según su tarifa para Perú, y la cuenta de WhatsApp Business
necesita un método de pago. Sin `WHATSAPP_OTP_TEMPLATE` el código va como texto libre (sirve para probar
escribiendo antes al número).

Si Meta rechaza el envío, `/wa/init-login` y `/wa/send-otp` responden 502 con `error: whatsapp_no_enviado`
y el código de error de Meta en `meta` (131047: fuera de la ventana de 24 h; 131042: problema de pago).

## Variables

`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_ID`,
`WHATSAPP_OTP_TEMPLATE`, `WHATSAPP_OTP_IDIOMA`, `GOOGLE_SERVICE_ACCOUNT`, `FIREBASE_PROJECT_ID` y
`FIRESTORE_DATABASE` (`(default)` en QA, `default` en prod).
