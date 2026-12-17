# sunat-ruc

Consulta de RUC para la web (registro B2B y habilitación de tostado): `GET /sunat/ruc?numero=20XXXXXXXXX`.

SUNAT no ofrece una API gratuita de consulta; sí publica cada día el **padrón reducido del RUC**
(~400 MB comprimidos, todos los contribuyentes con razón social, estado, condición, ubigeo y domicilio fiscal).
El workflow `padron-sunat.yml` lo descarga cada madrugada, lo parte en fragmentos pequeños por RUC
y los sube a un bucket privado de S3. Esta Lambda lee solo el fragmento del RUC pedido.

## Respuesta

- `200` `{ ruc, razonSocial, estado, condicion, ubigeo, direccion, activo, habido, actualizado }`
- `404` `{ error: 'NO_EXISTE' }`: el RUC es válido pero no está en el padrón.
- `400` `{ error: 'RUC_INVALIDO' }`: formato o dígito verificador incorrecto.
- `503` `{ error: 'SIN_INDICE' }`: el índice aún no se subió. La web deja escribir la razón social a mano.

## Pasos para activarla

1. Desplegar la Lambda (crea el bucket `tunaywasi-padron-sunat-<stage>`):
   ```bash
   cd lambda/sunat-ruc
   ALLOWED_ORIGIN=https://alpaso-mvp.web.app npx serverless@3 deploy --stage qa
   ```
2. Crear un usuario IAM solo para el workflow, con esta política (y su access key):
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       { "Effect": "Allow", "Action": ["s3:PutObject", "s3:DeleteObject"],
         "Resource": ["arn:aws:s3:::tunaywasi-padron-sunat-qa/padron/*", "arn:aws:s3:::tunaywasi-padron-sunat-prod/padron/*"] },
       { "Effect": "Allow", "Action": "s3:ListBucket",
         "Resource": ["arn:aws:s3:::tunaywasi-padron-sunat-qa", "arn:aws:s3:::tunaywasi-padron-sunat-prod"] }
     ]
   }
   ```
3. En GitHub: secretos `AWS_PADRON_ACCESS_KEY_ID` y `AWS_PADRON_SECRET_ACCESS_KEY`; variables
   `PADRON_BUCKET_QA` (y luego `PADRON_BUCKET_PROD`), y `LAMBDA_SUNAT_URL` / `LAMBDA_SUNAT_URL_PROD`
   con la URL base que da el deploy (sin `/sunat/ruc`).
4. Correr el workflow "Índice del padrón SUNAT" a mano una vez. El horario diario funciona desde `main`.

## Pruebas

`node --test test/indice.test.mjs` arma un índice con un padrón de prueba y consulta la Lambda contra la carpeta local.
