// /terminos · Mockup: tunay-wasi-docs/static/mockups/screens/landing-terminos.html
import React from 'react'
import { ConIndice, Marco } from '../publicas/Marco'

const SECCIONES: [string, string, React.ReactNode][] = [
  ['objeto', '1. Qué es TunayWasi', <><p>TunayWasi conecta a caficultores peruanos con personas y empresas que compran café verde, tostado o molido. La opera <b>ALPASO LIVE COMMERCE S.A.C.</b> como intermediario tecnológico: no produce, no vende ni distribuye el café publicado.</p>
    <ul><li>Los caficultores publican sus lotes.</li><li>Cualquiera puede ver el catálogo sin registrarse.</li><li>Se compra por presentación, o por volumen si eres una empresa aprobada.</li><li>Guardamos el pago hasta confirmar la entrega.</li><li>Atendemos los reclamos según estas reglas.</li></ul>
    <div className="aviso">No certificamos el sabor ni la frescura del café, ni garantizamos el servicio de las agencias de envío. Las clasificaciones y los análisis de fotos son solo una orientación.</div></>],
  ['registro', '2. Registro y acceso', <><ul><li>Debes tener al menos <b>18 años</b>.</li><li>Te registras con <b>Google o WhatsApp</b>, sin contraseña.</li><li><b>Lista de espera:</b> en la primera etapa, solo pueden comprar o vender las cuentas aprobadas.</li><li>Las <b>empresas</b> además validan su RUC para comprar.</li><li>Tus datos deben ser verdaderos y estar al día.</li><li>Eres responsable de lo que se haga desde tu cuenta.</li></ul></>],
  ['caficultor', '3. Obligaciones del caficultor', <><ul><li>Publicar datos y fotos reales de su café.</li><li>Despachar en <b>48 horas hábiles</b> desde que se confirma el pago y registrar la guía de envío.</li><li>Cumplir las normas sanitarias y de etiquetado (DIGESA y SENASA).</li><li>Mantener su stock al día.</li><li>Usar <b>doble empaque</b>: bolsa hermética y saco de polipropileno o caja sellada.</li><li>En pedidos de empresas desde S/ 500, declarar el valor en la agencia y subir la foto de la guía.</li><li>Ayudar a resolver los reclamos.</li></ul></>],
  ['comprador', '4. Obligaciones del comprador', <><ul><li>Pagar el total al hacer el pedido.</li><li>Dar una dirección correcta y recibir el pedido.</li><li>Confirmar o reclamar a tiempo: <b>48 horas</b> para personas y <b>72 horas</b> para empresas, desde la entrega.</li><li>Reclamar con hechos reales y pruebas.</li></ul></>],
  ['pago', '5. Pago seguro', <><div className="tabla"><table><tbody><tr><th>Qué pasa</th><th>Qué hacemos con el dinero</th></tr>
    <tr><td>El comprador paga</td><td>Lo guardamos en una cuenta separada.</td></tr>
    <tr><td>El caficultor registra la guía</td><td>Sigue guardado. El pedido va en camino.</td></tr>
    <tr><td>El comprador confirma que recibió</td><td>Pagamos al caficultor.</td></tr>
    <tr><td>Nadie confirma ni reclama</td><td>Se libera solo, 7 días después de llegar a la agencia.</td></tr>
    <tr><td>Hay un reclamo</td><td>Queda guardado mientras lo revisamos.</td></tr>
    <tr><td>El reclamo procede</td><td>Devolvemos todo o una parte al comprador.</td></tr>
    <tr><td>No se despacha en 48 horas hábiles</td><td>Se cancela y devolvemos el total.</td></tr></tbody></table></div>
    <p style={{ marginTop: '14px' }}><b>Cuándo cobra el caficultor:</b> ventas a personas, el viernes (corte el miércoles a las 23:59); ventas a empresas, al día hábil siguiente.</p></>],
  ['comision', '6. Comisión', <><ul><li><b>Durante la beta: 0%.</b></li><li>Después: 5% + IGV sobre el valor de cada venta completada, sin contar el envío.</li><li>Avisaremos con al menos <b>30 días</b> de anticipación.</li></ul></>],
  ['devol', '7. Reclamos y devoluciones', <><h4>Procede si</h4><ul><li>El café es distinto al publicado.</li><li>Llegó dañado.</li><li>Pesa menos de lo indicado (más de 5% en empresas).</li><li>No llegó en 10 días desde el despacho.</li></ul><h4>No procede si</h4><ul><li>Cambiaste de opinión sobre el sabor.</li><li>Pasó el plazo para reclamar.</li><li>Ya consumiste el café y no hay prueba del defecto.</li></ul></>],
  ['transporte', '8. Daños en el transporte', <><ul><li><b>Personas:</b> estás cubierto si reportas con foto o acta de la agencia dentro de 48 horas.</li><li><b>Empresas, desde S/ 500:</b> pagas un seguro de carga del 1%. Si el envío llega dañado, recibes el reembolso o un reenvío.</li><li><b>Empresas sin seguro:</b> el riesgo del transporte es del comprador, si el embalaje fue correcto.</li></ul></>],
  ['prohibido', '9. Lo que no está permitido', <><ul><li>Publicar información falsa o suplantar a otra persona.</li><li>Pagar o cobrar fuera de TunayWasi.</li><li>Presentar reclamos falsos.</li><li>Extraer datos del catálogo con programas sin autorización.</li></ul><p>Nuestra responsabilidad máxima es el monto de la compra en discusión, sin afectar los derechos que la ley da a los consumidores.</p></>],
  ['ley', '10. Propiedad y ley aplicable', <><p>La marca y el diseño de TunayWasi son de ALPASO LIVE COMMERCE S.A.C. Las fotos e historias de cada caficultor son suyas.</p><p>Se aplican las leyes del Perú, entre ellas la Ley 29571, la Ley 32495 y el Decreto Legislativo 1729. Las controversias se resuelven en los juzgados de Lima, sin perjuicio de tu derecho de acudir a INDECOPI.</p><p><b>ALPASO LIVE COMMERCE S.A.C.</b> · RUC 20615431631 · Cal. El Greco 223 Dpto. 302, San Borja, Lima · tunaywasi@gmail.com</p></>],
]

const TerminosONE: React.FC = () => <Marco volver><ConIndice secciones={SECCIONES} cabecera={<><span className="cupo">📜 Versión 1.2 · Diciembre 2026</span><h2 role="heading" aria-level={1}>Las reglas de TunayWasi, <em>en palabras simples.</em></h2><p>Qué puedes hacer, cómo cuidamos tu pago y qué le toca a cada parte.</p></>} /></Marco>

export default TerminosONE
