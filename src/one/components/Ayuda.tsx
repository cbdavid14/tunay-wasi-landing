// Explicaciones en palabras simples para el caficultor. Mismos textos que en los mockups (ayudas-caficultor.js) y Android.
import React from 'react'

type Texto = string | [titulo: string, texto: string][]
const AYUDAS = {
  proceso: ['¿Cuál es mi proceso?', [
    ['Lavado', 'despulpas el café, lo fermentas y lo lavas antes de secarlo.'],
    ['Natural', 'secas la cereza entera, con su cáscara.'],
    ['Honey', 'despulpas y secas el grano con su miel, sin lavarlo.'],
    ['Anaeróbico', 'fermentas el café en un tanque o bolsa cerrada, sin aire.']]],
  grano: ['¿Qué son estos datos y dónde los mido?', [
    ['Humedad', 'cuánta agua le queda al grano seco. Lo usual es de 10 a 12 %.'],
    ['Densidad', 'cuántos gramos pesa un litro de tu café verde.'],
    ['Tamaño del grano (malla)', 'el número de la zaranda donde se queda la mayoría de tus granos.'],
    ['¿Dónde?', 'en tu cooperativa, centro de acopio o laboratorio. Si no los mediste, déjalos vacíos: no inventes un número.']]],
  altitud: ['¿Cómo sé la altitud?', 'Es la altura de tu chacra en metros sobre el nivel del mar. Puedes verla en una app de altímetro o mapas, parado en tu chacra. Un valor aproximado sirve.'],
  saco: ['¿Qué saco es el mío?', [
    ['GrainPro', 'bolsa plástica gruesa que va dentro del saco y protege de la humedad.'],
    ['Yute', 'saco de fibra natural, el tradicional.'],
    ['Polipropileno', 'saco blanco de plástico tejido.']]],
  valvula: ['¿Qué es la válvula?', 'Es el botón con agujeritos de la bolsa. Deja salir el gas del café recién tostado sin que entre aire. Si tu bolsa no lo tiene, no la marques.'],
  cci: ['¿Qué es el CCI y dónde lo veo?', 'Es el número de 20 dígitos de tu cuenta para recibir dinero desde otro banco. Está en la app de tu banco, en los datos de tu cuenta. Debe estar a tu nombre. No es el número de tu tarjeta y nunca te pediremos tu clave.'],
  cobro: ['¿Cuándo me pagan?', [
    ['Si le vendiste a una persona', 'cobras el viernes, si confirmó que recibió el café hasta el miércoles. Si confirma después, el viernes siguiente.'],
    ['Si le vendiste café verde a un negocio', 'cobras 1 día hábil después de que confirme que lo recibió.'],
    ['Mientras tanto', 'TunayWasi ya tiene el pago y lo guarda hasta que el café llegue.']]],
  tostado: ['¿Qué es el RUC y DIGESA? ¿Los necesito?', [
    ['Café verde', 'no los necesitas, basta tu DNI.'],
    ['RUC 10', 'el RUC de una persona. Lleva tu número de DNI adentro.'],
    ['RUC 20', 'el RUC de una empresa o cooperativa.'],
    ['Registro Sanitario (DIGESA)', 'el permiso del Estado para vender alimentos envasados, como café tostado o molido.']]],
  sunat: ['¿Qué es «Activo» y «Habido»?', 'Activo: tu RUC está vigente. Habido: SUNAT encontró tu domicilio. Puedes verlo en «Consulta RUC» de SUNAT. Si no sale así, acércate a SUNAT para corregirlo.'],
  oferta: ['¿Cómo respondo una oferta?', [
    ['Aceptar', 'cierras el trato con ese precio y esos kilos.'],
    ['Proponer otro precio', 'le envías tu precio y el negocio responde.'],
    ['Rechazar', 'termina la conversación y no pasa nada con tu lote.'],
    ['Rondas', 'entre los dos pueden proponer hasta 3 veces. En la última solo se acepta o se rechaza.'],
    ['Seguro de carga', 'cuida el café durante el viaje cuando el pedido es de S/ 500 o más. Lo paga el negocio, no tú.']]],
  muestra: ['¿Para qué sirve la muestra?', [
    ['Muestra', 'el negocio prueba un poco de tu café antes de comprar.'],
    ['Catar', 'probarlo con cuidado y anotar su olor, sabor y acidez.'],
    ['Puntaje', 'la nota que le pone, sobre 100. Desde 80 se considera café de especialidad.'],
    ['Importante', 'es la opinión de ese negocio. No cambia el nivel de tu lote.']]],
  precio: ['¿Este es el precio de mi café?', [
    ['No', 'es solo una referencia. Tu precio lo pones tú.'],
    ['Pergamino', 'café que todavía tiene su cascarilla.'],
    ['Quintal (qq)', '46 kilos.']]],
  reclamo: ['¿Qué fotos me ayudan?', [
    ['Peso', 'el café sobre la balanza, con el número visible.'],
    ['Paquete', 'cerrado, antes de dejarlo en la agencia.'],
    ['Guía', 'el papel que te dio la agencia, donde se lea el peso.'],
    ['¿No pesaste el café?', 'la foto del papel de la agencia también sirve.']]],
  guia: ['¿Dónde está el número de guía?', 'En el papel que te da la agencia cuando dejas el paquete. Con ese número el comprador ve por dónde va su café. Tómale una foto y guárdalo.'],
  identidad: ['¿Para qué piden mi DNI?', 'Para comprobar que eres tú y que nadie venda café con tu nombre. Las fotos solo las ven tú y el equipo de TunayWasi.'],
  evidencias: ['¿Para qué sirven estos documentos?', 'Prueban lo que dices de tu café. Son opcionales: puedes vender sin ellos. Solo los negocios ven el nivel, y con él confían más en tu lote.'],
} satisfies Record<string, [string, Texto]>

const CSS = `
.ayu{margin:6px 0 0;font:500 12px/1.55 Montserrat,sans-serif;text-transform:none;letter-spacing:0;text-align:left;color:var(--tw-text)}
.ayu>summary{display:inline-flex;align-items:center;gap:6px;min-height:36px;cursor:pointer;list-style:none;font-weight:700;line-height:1.35;color:var(--tw-terra)}
.ayu>summary::-webkit-details-marker{display:none}
.ayu>summary::before{content:'?';flex:none;display:grid;place-items:center;width:17px;height:17px;border:1.5px solid currentColor;border-radius:50%;font-size:11px;font-weight:800}
.ayu>summary:focus-visible{outline:2px solid #6d8e68;outline-offset:2px;border-radius:6px}
.ayu>div{margin:2px 0 10px;padding:10px 12px;border-left:3px solid #6d8e68;border-radius:0 8px 8px 0;background:rgba(109,142,104,.13)}
.ayu>div p{margin:0}.ayu>div p+p{margin-top:6px}
`

/** Pregunta corta que se abre al tocarla, debajo del campo que explica. */
export const Ayuda: React.FC<{ k: keyof typeof AYUDAS }> = ({ k }) => {
  const [titulo, texto] = AYUDAS[k] as [string, Texto]
  return (
    <details className="ayu">
      <style>{CSS}</style>
      <summary>{titulo}</summary>
      <div>{typeof texto === 'string' ? <p>{texto}</p>
        : texto.map(([t, x]) => <p key={t}><b>{t}{t.endsWith('?') ? '' : ':'}</b> {x}</p>)}</div>
    </details>
  )
}
